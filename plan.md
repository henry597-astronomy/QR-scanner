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

The user's supplied MealTrack reference sets the visual direction: a polished campus operations dashboard with a deep-navy navigation rail, vivid blue welcome banner, illustrated school campus, bright attendance cards and a clear recent-activity column. The product remains a practical offline meal desk rather than a static mockup.

- **Design Movement:** campus-modern administration console, inspired by the supplied school dining dashboard.
- **Core Principles:** glanceable meal status; clear school identity; touch-friendly controls; confident color without obscuring operational data.
- **Color Philosophy:** midnight navy anchors navigation; campus blue marks primary actions; sky, mint and violet distinguish student/meal summary cards; semantic green/orange/red remains reserved for success, duplicates and unknown IDs.
- **Layout Paradigm:** persistent dark left rail on wide screens, compact dark bottom navigation on phones, a campus welcome banner above three summary cards and meal-session tiles, with activity beside trends.
- **Signature Elements:** illustrated school silhouette in the banner; vivid per-meal attendance cards; a persistent local/offline status indicator.
- **Interaction Philosophy:** direct touch navigation, one-tap route to scanning, immediate local confirmation, no network dependency for normal operations.
- **Animation:** restrained 150–220 ms transitions; success pulse only after persisted writes; respect reduced-motion preferences.
- **Typography System:** clear system sans-serif, high-contrast compact labels and large tabular counts for quick reading across a dining counter.
- **Brand Essence:** the dependable offline meal desk for DODOLA IFA BORU SPECIAL BOARDING SECONDARY SCHOOL; clear, energetic and accountable.
- **Brand Voice:** concise and reassuring. Examples: “Smart. Fast. Reliable.” “Recorded on this tablet.”
- **Wordmark & Logo:** MealTrack wordmark paired with the utensil mark, with the full school name shown in the app identity and dashboard welcome banner.
- **Signature Brand Color:** campus blue `#1477ff`, grounded by deep navy `#081a36`.

## Constraints
Normal meal operations must not rely on network access. Camera scanning requires a browser with camera permission and a secure context; manual plain-text ID entry is provided as fallback. Full airplane-mode and camera verification must be done on the actual Android tablet before claiming production-verified offline operation. Hosting (including Vercel) serves app files only; IndexedDB data remains per browser/device and must be backed up before browser-data reset.