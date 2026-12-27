# V14 React Rebuild

## Status
V14 now contains a functional React application on the isolated branch \`refactor/react-v14\`.
The production \`main\` branch and its root V13 entry point are not modified.

## Included in this implementation pass
- React 19 + Vite application shell with Redux Toolkit state.
- Responsive pages for overview, summon, collection, showcase, upgrade, ranking, card management, and settings.
- Built-in catalogue copied from V13 with card IDs, photo URLs, and metadata unchanged.
- Original localStorage keys and IndexedDB database/version/store/record identifiers.
- JSON V5 backup export and validated, user-confirmed restore.
- Rarity weights, special SP weighting, pity, hourly tickets, movie completion reward, duplicate exchange, star upgrade and ranking calculations.
- Custom card creation/editing, built-in overrides, hide/delete, CSV card import, and photo data URL support.
- Vitest coverage for domain rules and storage compatibility.
- Hash navigation for static hosting paths.

## Data protection
- V14 intentionally uses the original V13 storage keys rather than creating a parallel profile.
- IndexedDB remains version 1 and uses the existing \`appData\` store and \`managerData\` record.
- If IndexedDB cannot be read, card writes are disabled rather than writing an empty manager record.
- Existing IDs and photo fields are retained. Built-in cards merge with saved overrides; custom cards remain in their existing record.
- Legacy rarity normalization follows V13's schema-version mapping and is persisted using the existing IndexedDB version and record; no database upgrade is performed.
- Backup restore requires explicit confirmation.

## Known compatibility gaps before production promotion
V14 covers the core workflows but is not yet a pixel-perfect reproduction of every V13 modal and secondary feature. In particular, external TMDB lookup, the complete movie-metadata bulk-import workflow, every detail dialog action, the V13 service-worker update flow, all legacy micro-animations, and a real-browser restore exercise still require verification/migration. V13 on \`main\` is the rollback option.

## Commands
- \`npm run dev:v14\`
- \`npm run test:v14\`
- \`npm run build:v14\`

Do not promote V14 to the production entry point until CI and real-browser backup/restore checks pass.
