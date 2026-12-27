import { describe, expect, it } from "vitest";
import {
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
  it("keeps the known V13 storage identifiers stable", () => {
    expect(LEGACY_STORAGE_KEYS.playerState).toBe("starry-cbiz-cards-v1");
    expect(LEGACY_STORAGE_KEYS.ticketState).toBe("starry-cbiz-ticket-state-v1");
    expect(LEGACY_STORAGE_KEYS.indexedDbName).toBe("starry-cbiz-manager-db");
    expect(LEGACY_STORAGE_KEYS.indexedDbVersion).toBe(1);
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

  it("returns a read-only snapshot of the two localStorage payloads", () => {
    const storage = createStorage({
      [LEGACY_STORAGE_KEYS.playerState]: JSON.stringify({ favorites: ["cardA"] }),
      [LEGACY_STORAGE_KEYS.ticketState]: JSON.stringify({ tickets: 4 })
    });
    expect(readLegacySnapshot(storage)).toEqual({
      playerState: { favorites: ["cardA"] },
      ticketState: { tickets: 4 }
    });
  });
});