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
- [x] Inventory V13 localStorage keys and primary payloads.
- [x] Inventory the IndexedDB database, object store, record key, and manager-data sections.
- [ ] Capture representative V13 JSON V5 backup fixtures from a real browser profile (with private image data excluded).
- [ ] Record every current game rule and scoring formula as domain specifications.
- [ ] Establish baseline behavior tests for the live V13 app.

### Confirmed V13 persistence contract

| Storage | Identifier | Data |
|---|---|---|
| localStorage | `starry-cbiz-cards-v1` | `owned`, `favorites`, `cardProgress` |
| localStorage | `starry-cdrama-ticket-state-v1` | tickets, movie tickets, accrual timestamp, pity misses, completed movies |
| localStorage | `starry-cdrama-ui-preferences-v1` | theme and density |
| IndexedDB | `starry-cbiz-manager-db`, version 1 | database |
| IndexedDB object store | `appData` | key/value store, no explicit keyPath |
| IndexedDB record | key `managerData` | custom cards, overrides, hidden/deleted IDs, actor/movie metadata, movie preferences, collection presets, rarity schema version |

V13 JSON backup is format version 5. Its envelope contains `managerData`, `state`, `uiPreferences`, and `ticketState`. The V14 compatibility layer now documents these identifiers and reads localStorage only. It does not open or mutate the V13 IndexedDB database.

### Data-safety observations

- Custom card photos are stored inside manager records; preserve the original photo data and card IDs byte-for-byte unless a separately tested transformation is required.
- V13 startup normalizes manager records and may migrate rarity labels according to `raritySchemaVersion`. V14 must not re-run or reinterpret that migration implicitly.
- The current code rebuilds the active card list and prunes owned/favorite entries for IDs that are no longer active. This behavior must be explicitly tested before being ported.
- The manager restore flow replaces current manager data and player state after confirmation. V14 should retain preview, duplicate-ID warnings, stale-owned checks, and explicit confirmation.
- Do not open the existing IndexedDB with a higher version during discovery. An IndexedDB version bump can trigger `onupgradeneeded`.

## Phase 1 — Data compatibility

- [x] Document the exact legacy storage identifiers and backup envelope.
- [x] Add tests for the read-only localStorage compatibility boundary and schema contract.
- [ ] Implement a read-only IndexedDB adapter with no upgrade path.
- [ ] Implement validated, versioned import parsing without writing to player storage.
- [ ] Add migration preview and conflict report.
- [ ] Add backup/restore round-trip tests using sanitized V13 fixtures.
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

Keep the current V13 rules as the source of truth during this phase. Do not infer or simplify rules from UI labels; extract exact behavior and cover it with tests first.

## Phase 3 — Release

- [ ] Mobile and desktop regression tests.
- [ ] Offline/PWA and service-worker cache tests.
- [ ] Build and browser smoke tests.
- [ ] Verify V13 backup restore in V14 and V14 export compatibility policy.
- [ ] Deploy V14 only after explicit release review; retain a rollback path to V13.

## Non-negotiable invariants

- Never overwrite the V13 production branch during migration.
- Never silently reset or reseed player-owned data.
- Never change rarity tiers, scoring, draw odds, ticket rules, or upgrade rules as an accidental side effect of a framework migration.
- Preserve existing card IDs and user-created card records.
