/**
 * Read-only compatibility boundary for the V13 browser storage.
 *
 * V13 uses localStorage for player progress, tickets, and UI preferences.
 * Custom cards and manager metadata live in one IndexedDB object store.
 * This module deliberately does not open, upgrade, clear, or write to V13.
 */
export const LEGACY_STORAGE_KEYS = Object.freeze({
  playerState: "starry-cbiz-cards-v1",
  ticketState: "starry-cdrama-ticket-state-v1",
  uiPreferences: "starry-cdrama-ui-preferences-v1",
  indexedDbName: "starry-cbiz-manager-db",
  indexedDbVersion: 1,
  indexedDbStore: "appData",
  indexedDbManagerRecord: "managerData"
});

export const LEGACY_BACKUP_FORMAT = Object.freeze({
  app: "Starry C-Drama Cards",
  version: 5,
  fields: Object.freeze([
    "managerData",
    "state",
    "uiPreferences",
    "ticketState"
  ])
});

export const LEGACY_MANAGER_DATA_FIELDS = Object.freeze([
  "raritySchemaVersion",
  "custom",
  "overrides",
  "hidden",
  "deleted",
  "actorMetadata",
  "movieMetadata",
  "moviePreferences",
  "collectionPresets"
]);

export function readLegacyJson(key, storage = globalThis.localStorage) {
  if (!storage) return null;
  try {
    const raw = storage.getItem(key);
    return raw === null ? null : JSON.parse(raw);
  } catch {
    return null;
  }
}

export function readLegacySnapshot(storage = globalThis.localStorage) {
  return {
    playerState: readLegacyJson(LEGACY_STORAGE_KEYS.playerState, storage),
    ticketState: readLegacyJson(LEGACY_STORAGE_KEYS.ticketState, storage),
    uiPreferences: readLegacyJson(LEGACY_STORAGE_KEYS.uiPreferences, storage)
  };
}

/**
 * V13 IndexedDB schema observed in js/storage.js:
 * database starry-cbiz-manager-db, version 1, object store appData,
 * no explicit keyPath; manager data is stored under key "managerData".
 *
 * Keep access disabled until a dedicated, read-only IndexedDB adapter and
 * migration tests are implemented. Never call indexedDB.open(name, higherVersion)
 * during discovery because that could trigger an upgrade.
 */
export const LEGACY_INDEXED_DB_POLICY = "read-only-until-schema-audit";
