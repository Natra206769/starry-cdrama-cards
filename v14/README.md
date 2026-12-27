# Starry C-Drama Cards V14 (React migration workspace)

This folder contains the isolated V14 React/Vite application. The existing V13
GitHub Pages entry point at the repository root is intentionally untouched.

## Commands

- `npm install`
- `npm run dev:v14`
- `npm run build:v14`
- `npm run preview:v14`

## Migration safety rules

1. V13 remains the production version until V14 passes the migration checklist.
2. The legacy localStorage keys are read-only compatibility references for now.
3. Do not open/upgrade/clear the legacy IndexedDB database before its object
   stores, indexes, key paths, and binary image records have been audited.
4. Preserve the V13 JSON backup format (currently version 5) and test both
   import and restore using representative backups.
5. Do not replace player-owned data with seed/demo data.
6. Port and test domain logic before replacing the corresponding V13 feature.

## Initial scope

This is a working application shell, route skeleton, Redux store, design tokens,
and a deliberately read-only legacy storage boundary. Feature screens are
placeholders until their V13 behavior has been inventoried and ported.
