import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { db, getSettings, recordMeal, type MealType } from './db';

beforeEach(async () => { await db.delete(); await db.open(); });
afterEach(async () => { await db.delete(); });

describe('local settings', () => {
  it('reads defaults in the read-only transaction used by live queries without writing', async () => {
    const settings = await db.transaction('r', db.settings, () => getSettings());
    expect(settings).toMatchObject({ key: 'main', setupComplete: false, activeMeal: 'Breakfast' });
    expect(await db.settings.count()).toBe(0);
  });
});

describe('local meal attendance', () => {
  it('allows one record per student, local date and meal and rejects a duplicate', async () => {
    await db.students.add({ id: 'STD001', fullName: 'Student One', grade: '11', className: '11A', active: true, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() });
    const at = new Date(2026, 11, 3, 8, 10, 30);
    expect(await recordMeal('STD001', 'Breakfast', at)).toMatchObject({ ok: true, date: '2026-12-03' });
    expect(await recordMeal('STD001', 'Breakfast', new Date(2026, 11, 3, 8, 12))).toMatchObject({ ok: false, reason: 'duplicate' });
    expect(await db.attendance.count()).toBe(1);
  });

  it('treats breakfast, lunch and dinner independently and resets the key on the next local date', async () => {
    const day1 = new Date(2026, 11, 3, 8, 0);
    const meals: MealType[] = ['Breakfast', 'Lunch', 'Dinner'];
    for (const meal of meals) expect((await recordMeal('STD002', meal, day1)).ok).toBe(true);
    expect((await recordMeal('STD002', 'Breakfast', new Date(2026, 11, 4, 8))).ok).toBe(true);
    expect(await db.attendance.count()).toBe(4);
  });

  it('writes an audit record atomically with a successful attendance record', async () => {
    await recordMeal('STD003', 'Lunch', new Date(2026, 11, 3, 12, 15));
    expect(await db.audit.where('action').equals('Meal served').count()).toBe(1);
    expect(await db.attendance.count()).toBe(1);
  });
});
