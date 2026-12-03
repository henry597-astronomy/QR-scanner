import * as XLSX from 'xlsx';
import { db, getSettings, logAudit, type AppSettings, type Attendance, type Student } from './db';

const toHex = (buffer: ArrayBuffer) => [...new Uint8Array(buffer)].map(x => x.toString(16).padStart(2, '0')).join('');
export async function hashSecret(value: string) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(value), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: 150000, hash: 'SHA-256' }, key, 256);
  return `${toHex(salt.buffer)}:${toHex(bits)}`;
}
export async function verifySecret(value: string, saved?: string) {
  if (!saved) return false;
  const [saltHex, expected] = saved.split(':');
  const salt = new Uint8Array(saltHex.match(/.{1,2}/g)?.map(x => parseInt(x, 16)) ?? []);
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(value), 'PBKDF2', false, ['deriveBits']);
  const got = toHex(await crypto.subtle.deriveBits({ name: 'PBKDF2', salt, iterations: 150000, hash: 'SHA-256' }, key, 256));
  return got === expected;
}
export function makeRecoveryKey() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return [...bytes].map(v => chars[v % chars.length]).join('').match(/.{1,4}/g)!.join('-');
}
export function downloadBlob(name: string, content: BlobPart, type = 'application/octet-stream') {
  const url = URL.createObjectURL(new Blob([content], { type })); const a = document.createElement('a'); a.href = url; a.download = name; a.click(); URL.revokeObjectURL(url);
}
export function exportXlsx(name: string, sheet: string, rows: object[]) {
  const book = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(book, XLSX.utils.json_to_sheet(rows), sheet); XLSX.writeFile(book, name);
}
export function exportCsv(name: string, rows: object[]) {
  const sheet = XLSX.utils.json_to_sheet(rows); downloadBlob(name, XLSX.utils.sheet_to_csv(sheet), 'text/csv;charset=utf-8');
}
export function parseStudentFile(file: File): Promise<Record<string, string>[]> {
  return file.arrayBuffer().then(buffer => {
    const wb = XLSX.read(buffer, { type: 'array' }); const sheet = wb.Sheets[wb.SheetNames[0]];
    return XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '', raw: false }).map(row => Object.fromEntries(Object.entries(row).map(([k,v]) => [k, String(v ?? '').trim()])));
  });
}
export async function exportBackup() {
  const data = { app: 'MealTrack', schemaVersion: 1, exportedAt: new Date().toISOString(), students: await db.students.toArray(), attendance: await db.attendance.toArray(), audit: await db.audit.toArray(), settings: await getSettings() };
  return JSON.stringify(data, null, 2);
}
export async function validateBackup(file: File) {
  const raw = JSON.parse(await file.text());
  if (raw?.app !== 'MealTrack' || raw?.schemaVersion !== 1 || !Array.isArray(raw.students) || !Array.isArray(raw.attendance) || !Array.isArray(raw.audit) || !raw.settings) throw new Error('This is not a supported MealTrack backup.');
  const ids = new Set<string>(); const normalizedIds = new Set<string>();
  for (const s of raw.students) { const normalized=String(s.id??'').trim().toLowerCase();if (!normalized || !String(s.fullName??'').trim() || normalizedIds.has(normalized)) throw new Error('Backup contains a missing or duplicate student ID.');ids.add(s.id);normalizedIds.add(normalized); }
  for (const a of raw.attendance) if (!ids.has(a.studentId) || !/^\d{4}-\d{2}-\d{2}$/.test(a.date) || !['Breakfast','Lunch','Dinner'].includes(a.mealType) || !Number.isFinite(Date.parse(a.scannedAt))) throw new Error('Backup contains an invalid meal record.');
  const st=raw.settings;const validMeals=['Breakfast','Lunch','Dinner'];
  if(st.key!=='main'||st.setupComplete!==true||typeof st.pinHash!=='string'||!st.pinHash.includes(':')||typeof st.recoveryHash!=='string'||!st.recoveryHash.includes(':')||!validMeals.includes(st.activeMeal)||!['light','dark'].includes(st.theme)||typeof st.sound!=='boolean'||typeof st.vibration!=='boolean'||!st.schedules||validMeals.some(m=>!/^\d{2}:\d{2}$/.test(st.schedules[m]?.start??'')||!/^\d{2}:\d{2}$/.test(st.schedules[m]?.end??''))) throw new Error('Backup is missing valid local administrator credentials or settings. Restore a complete MealTrack backup.');
  return raw as { students: Student[]; attendance: Attendance[]; audit: Array<{id?:number;at:string;action:string;detail:string;actor:string}>; settings: AppSettings };
}
export async function restoreBackup(data: Awaited<ReturnType<typeof validateBackup>>, replace: boolean) {
  await db.transaction('rw', db.students, db.attendance, db.audit, db.settings, async () => {
    if (replace) { await db.students.clear(); await db.attendance.clear(); await db.audit.clear(); }
    await db.students.bulkPut(data.students); await db.attendance.bulkPut(data.attendance); await db.audit.bulkAdd(data.audit.map(({id,...entry}) => entry));
    await db.settings.put(data.settings);
    await db.audit.add({ at: new Date().toISOString(), action: 'Database restored', detail: replace ? 'Full backup replaced local data' : 'Backup merged with local data', actor: 'Administrator' });
  });
}
export async function updateBackupTime() {
  const settings = await getSettings(); await db.settings.put({ ...settings, lastBackupAt: new Date().toISOString() });
  await logAudit('Backup exported', 'Complete local database backup downloaded.');
}
