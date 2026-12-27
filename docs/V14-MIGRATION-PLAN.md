# V14 React Rebuild — Migration Plan

## Baseline

- Production branch: `main` (V13 remains untouched).
- Work branch: `refactor/react-v14`.
- V14 app is isolated under `v14/`; the root `index.html` remains the live V13 entry point.
- Frontend foundation: React, Vite, React Router, Redux Toolkit, Motion, Lucide React.
- Test runner: Vitest.

## Phase 0 — Safety and inventory

- [x] Create an isolated migration branch.
- [x] Add a separate V14 application entry point.
- [x] Record the known V13 localStorage identifiers.
- [ ] Inventory every localStorage key and value schema.
- [ ] Inventory IndexedDB object stores, indexes, key paths, and image blobs.
- [ ] Capture representative V13 JSON V5 backup fixtures.
- [ ] Record current game rules and scoring formulas as domain specifications.
- [ ] Establish baseline behavior tests.

## Phase 1 — Data compatibility

- [ ] Implement validated, versioned import parsing without writing to player storage.
- [ ] Add migration preview and conflict report.
- [ ] Add backup/restore round-trip tests.
- [ ] Add IndexedDB compatibility tests using a copied test database.
- [ ] Require explicit user confirmation before any destructive replacement.

## Phase 2 — Feature migration

Suggested order:
1. Shared card model and rarity/scoring domain rules.
2. Collection and card detail.
3. Card manager and custom-card image persistence.
4. Summon/gacha and ticket/pity state.
5. Showcase.
6. Leaderboard.
7. Settings, backup, restore, and PWA behavior.

## Phase 3 — Release

- [ ] Mobile and desktop regression tests.
- [ ] Offline/PWA and service-worker cache tests.
- [ ] Build and browser smoke tests.
- [ ] Verify V13 backup restore in V14 and V14 export compatibility policy.
- [ ] Deploy V14 only after explicit release review; retain a rollback path to V13.

## Non-negotiable invariants

- Never overwrite the V13 production branch during migration.
- Never silently reset or reseed player-owned data.
- Never change rarity tiers, scoring, draw odds, ticket rules, or upgrade rules
  as an accidental side effect of a framework migration.
- Preserve existing card IDs and user-created card records.
