import { describe, expect, it } from 'vitest';
import { defaultSettings } from './db';
import { validateBackup } from './lib';

function backupFile(settings: unknown) {
  const backup = { app: 'MealTrack', schemaVersion: 1, students: [], attendance: [], audit: [], settings };
  return new Blob([JSON.stringify(backup)], { type: 'application/json' }) as File;
}

describe('backup validation', () => {
  it('rejects a backup that would restore a locked-out administrator state', async () => {
    await expect(validateBackup(backupFile({ key: 'main', setupComplete: true }))).rejects.toThrow('administrator credentials or settings');
  });
  it('accepts a complete locally recoverable backup', async () => {
    const settings = { ...defaultSettings, setupComplete: true, pinHash: 'salt:pin', recoveryHash: 'salt:recovery' };
    const validated = await validateBackup(backupFile(settings));
    expect(validated.settings.setupComplete).toBe(true);
    expect(validated.settings.recoveryHash).toContain(':');
  });
});
