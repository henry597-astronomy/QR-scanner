import Dexie, { type Table } from 'dexie';

export type MealType = 'Breakfast' | 'Lunch' | 'Dinner';
export type Student = { id: string; fullName: string; grade: string; className: string; active: boolean; createdAt: string; updatedAt: string };
export type Attendance = { studentId: string; date: string; mealType: MealType; scannedAt: string; corrected?: boolean };
export type AuditEntry = { id?: number; at: string; action: string; detail: string; actor: string };
export type AppSettings = {
  key: 'main'; pinHash?: string; recoveryHash?: string; activeMeal: MealType; theme: 'light' | 'dark'; sound: boolean; vibration: boolean;
  schedules: Record<MealType, { start: string; end: string }>; lastBackupAt?: string; setupComplete: boolean;
};

export class MealTrackDB extends Dexie {
  students!: Table<Student, string>;
  attendance!: Table<Attendance, [string, string, MealType]>;
  audit!: Table<AuditEntry, number>;
  settings!: Table<AppSettings, 'main'>;
  constructor() {
    super('MealTrackLocal');
    this.version(1).stores({
      students: '&id, fullName, grade, className, active, updatedAt',
      attendance: '[studentId+date+mealType], studentId, date, mealType, scannedAt, [date+mealType]',
      audit: '++id, at, action',
      settings: '&key',
    });
  }
}
export const db = new MealTrackDB();
export const mealTypes: MealType[] = ['Breakfast', 'Lunch', 'Dinner'];
export const defaultSettings: AppSettings = {
  key: 'main', activeMeal: 'Breakfast', theme: 'light', sound: true, vibration: true, setupComplete: false,
  schedules: { Breakfast: { start: '07:00', end: '09:00' }, Lunch: { start: '12:00', end: '14:00' }, Dinner: { start: '18:00', end: '20:00' } },
};
export async function getSettings(): Promise<AppSettings> {
  let row = await db.settings.get('main');
  if (!row) { row = defaultSettings; await db.settings.put(row); }
  return { ...defaultSettings, ...row, schedules: { ...defaultSettings.schedules, ...row.schedules } };
}
export function localDateKey(date = new Date()): string {
  const y = date.getFullYear(), m = String(date.getMonth() + 1).padStart(2, '0'), d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}
export async function logAudit(action: string, detail: string, actor = 'Administrator') {
  await db.audit.add({ at: new Date().toISOString(), action, detail, actor });
}
export async function recordMeal(studentId: string, mealType: MealType, at = new Date()) {
  const date = localDateKey(at);
  try {
    await db.transaction('rw', db.attendance, db.audit, async () => {
      await db.attendance.add({ studentId, date, mealType, scannedAt: at.toISOString() });
      await db.audit.add({ at: at.toISOString(), action: 'Meal served', detail: `${mealType} recorded for ${studentId} on ${date}`, actor: 'Staff' });
    });
    return { ok: true as const, date };
  } catch (error) {
    if (error instanceof Dexie.ConstraintError || (error as { name?: string })?.name === 'ConstraintError') return { ok: false as const, reason: 'duplicate' as const, date };
    throw error;
  }
}
