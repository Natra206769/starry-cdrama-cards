import { describe, expect, it } from "vitest";
import {
  LEGACY_BACKUP_FORMAT,
  LEGACY_INDEXED_DB_POLICY,
  LEGACY_MANAGER_DATA_FIELDS,
  LEGACY_STORAGE_KEYS,
  readLegacyJson,
  readLegacySnapshot
} from "./legacyStorage.js";

function createStorage(entries = {}) {
  return {
    getItem(key) {
      return Object.hasOwn(entries, key) ? entries[key] : null;
    }
  };
}

describe("V13 storage compatibility boundary", () => {
  it("keeps every discovered V13 storage identifier stable", () => {
    expect(LEGACY_STORAGE_KEYS).toMatchObject({
      playerState: "starry-cbiz-cards-v1",
      ticketState: "starry-cdrama-ticket-state-v1",
      uiPreferences: "starry-cdrama-ui-preferences-v1",
      indexedDbName: "starry-cbiz-manager-db",
      indexedDbVersion: 1,
      indexedDbStore: "appData",
      indexedDbManagerRecord: "managerData"
    });
  });

  it("describes the existing V13 JSON V5 backup envelope", () => {
    expect(LEGACY_BACKUP_FORMAT.version).toBe(5);
    expect(LEGACY_BACKUP_FORMAT.fields).toEqual([
      "managerData", "state", "uiPreferences", "ticketState"
    ]);
  });

  it("records all manager data sections that must survive migration", () => {
    expect(LEGACY_MANAGER_DATA_FIELDS).toContain("custom");
    expect(LEGACY_MANAGER_DATA_FIELDS).toContain("overrides");
    expect(LEGACY_MANAGER_DATA_FIELDS).toContain("hidden");
    expect(LEGACY_MANAGER_DATA_FIELDS).toContain("deleted");
    expect(LEGACY_MANAGER_DATA_FIELDS).toContain("actorMetadata");
    expect(LEGACY_MANAGER_DATA_FIELDS).toContain("movieMetadata");
    expect(LEGACY_MANAGER_DATA_FIELDS).toContain("moviePreferences");
    expect(LEGACY_MANAGER_DATA_FIELDS).toContain("collectionPresets");
    expect(LEGACY_MANAGER_DATA_FIELDS).toContain("raritySchemaVersion");
  });

  it("reads valid JSON without modifying the source storage", () => {
    const storage = createStorage({
      [LEGACY_STORAGE_KEYS.playerState]: JSON.stringify({ owned: { cardA: 2 } })
    });
    expect(readLegacyJson(LEGACY_STORAGE_KEYS.playerState, storage))
      .toEqual({ owned: { cardA: 2 } });
  });

  it("returns null for missing or malformed values", () => {
    const storage = createStorage({
      [LEGACY_STORAGE_KEYS.playerState]: "{not-json"
    });
    expect(readLegacyJson("missing", storage)).toBeNull();
    expect(readLegacyJson(LEGACY_STORAGE_KEYS.playerState, storage)).toBeNull();
  });

  it("returns a snapshot of all three localStorage payloads", () => {
    const storage = createStorage({
      [LEGACY_STORAGE_KEYS.playerState]: JSON.stringify({ favorites: ["cardA"] }),
      [LEGACY_STORAGE_KEYS.ticketState]: JSON.stringify({ tickets: 4 }),
      [LEGACY_STORAGE_KEYS.uiPreferences]: JSON.stringify({ theme: "violet" })
    });
    expect(readLegacySnapshot(storage)).toEqual({
      playerState: { favorites: ["cardA"] },
      ticketState: { tickets: 4 },
      uiPreferences: { theme: "violet" }
    });
  });

  it("keeps IndexedDB access explicitly disabled during inventory", () => {
    expect(LEGACY_INDEXED_DB_POLICY).toBe("read-only-until-schema-audit");
  });
});
