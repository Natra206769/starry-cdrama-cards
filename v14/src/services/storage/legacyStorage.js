/**
 * Read-only compatibility boundary for the V13 browser storage.
 *
 * Do not rename these keys or write to them from V14 until the V13 data
 * inventory and migration tests are complete.
 */
export const LEGACY_STORAGE_KEYS = Object.freeze({
  playerState: "starry-cbiz-cards-v1",
  ticketState: "starry-cbiz-ticket-state-v1",
  indexedDbName: "starry-cbiz-manager-db",
  indexedDbVersion: 1
});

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
    ticketState: readLegacyJson(LEGACY_STORAGE_KEYS.ticketState, storage)
  };
}

/**
 * IndexedDB store names and record schemas must be inventoried from V13
 * before opening or migrating the database. This module intentionally
 * does not open, upgrade, clear, or write to the legacy database.
 */
export const LEGACY_INDEXED_DB_POLICY = "read-only-until-schema-audit";
