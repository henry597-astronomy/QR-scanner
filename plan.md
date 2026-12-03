# MealTrack implementation plan

## Product and architecture
MealTrack is an installable, offline-first QR meal attendance PWA for one Android tablet. It is a client-only React + TypeScript + Vite application. Dexie/IndexedDB is the source of truth for students, attendance, settings and audit history; no server, cloud database or external runtime API is used. The Vite PWA plugin precaches the app shell and static dependencies. ZXing browser camera decoding handles plain-text student IDs; a manual ID field remains available for tablet camera/permission contingencies. SheetJS handles XLSX/CSV import and export; Recharts visualizes local attendance. All dates use local device time. Attendance's compound primary key is `[studentId+date+mealType]`, and a Dexie transaction atomically inserts records and audit events.

Student import supports header detection, user-mapped columns, editable row preview, duplicate/missing-field flags and confirm-to-save. Student management supports CRUD, active status, filtering and student history. Attendance and reports read only local records. Backup exports validated JSON and spreadsheet files; restore validates schema before replace/merge and requests explicit confirmation. Administrator setup hashes the PIN and a one-time recovery key using Web Crypto; protected changes and destructive actions create audit events. Local PIN is a deterrent, not device-level encryption; backups must be kept securely.

## Structure
- `src/db/`: IndexedDB schema, typed tables, settings initialization, attendance transaction and audit helpers.
- `src/components/`: app shell, navigation, scanner, import wizard and shared controls.
- `src/pages/`: dashboard, scan, students, attendance/history, reports, backup and settings views, composed in `App.tsx`.
- `src/lib/`: import/export, backup, date, security and report utilities.
- `public/`: local PWA icons and route manifest.
- Root: Vite/TypeScript/Tailwind/PWA config, package manifest, README, plan and outcome-based TODO.

## Design
Style options: (A) **Civic Fieldbook** — an editorial school operations console with restrained green ink, warm paper, clear tables (0.08); (B) **Neo-Glass Campus** — translucent panels and vivid gradients (0.04); (C) **Playful Classroom** — colorful illustrated cards and soft rounded shapes (0.07). Selected: **Civic Fieldbook**, for legibility, trust and fast scanning in a busy dining hall.

- **Design Movement:** contemporary civic-service editorial design, adapted for high-contrast tablet touch use.
- **Core Principles:** glanceable status; large forgiving touch targets; restrained, semantic color; useful density without clutter.
- **Color Philosophy:** forest green indicates the active operational path and success; warm off-white reduces glare; amber flags duplicates; red is reserved for unknown IDs and destructive warnings; ink/navy anchors data.
- **Layout Paradigm:** persistent left rail on wide screens, compact bottom navigation on small screens; main work area begins with a clear page title and operational status, then focused panels.
- **Signature Elements:** a scan-frame motif; a compact meal-session selector; small date/status chips with clear labels.
- **Interaction Philosophy:** direct manipulation, immediate local confirmation, undo/correction with a trace, no hidden dependencies on connectivity.
- **Animation:** short 150–220 ms opacity/translate transitions; success pulse only after persisted writes; respect reduced-motion preferences.
- **Typography System:** system UI sans for dense controls and data; strong size/weight hierarchy; tabular numerals for counts and times.
- **Brand Essence:** the dependable local meal desk for school dining staff; **clear, steady, accountable**.
- **Brand Voice:** concise, operational, reassuring. Examples: “Lunch is ready to scan.” “Recorded on this tablet.”
- **Wordmark & Logo:** custom two-leaf/plate monogram in a rounded square beside the MealTrack wordmark.
- **Signature Brand Color:** deep campus green `#14704f`.

## Constraints
Normal meal operations must not rely on network access. Camera scanning requires a browser with camera permission and a secure context; manual plain-text ID entry is provided as fallback. Full airplane-mode and camera verification must be done on the actual Android tablet before claiming production-verified offline operation. Hosting (including Vercel) serves app files only; IndexedDB data remains per browser/device and must be backed up before browser-data reset.