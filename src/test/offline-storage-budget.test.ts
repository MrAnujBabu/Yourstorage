import { describe, expect, it } from "vitest";
import { offlineStorageBudget } from "@/lib/offline-storage-budget";
const MiB = 1024 ** 2;
describe("Adaptive offline storage", () => {
  it("scales past 500 MB on a device with sufficient app storage", () => { expect(offlineStorageBudget({ quota: 10 * 1024 * MiB, usage: 1024 * MiB }, 600 * MiB).available).toBeGreaterThan(500 * MiB); });
  it("leaves ten percent of the app quota unused", () => { expect(offlineStorageBudget({ quota: 1000, usage: 300 }, 200)).toEqual({ used: 200, budget: 800, available: 600, reserve: 100 }); });
  it("accounts for stored bytes even when an estimate underreports usage", () => { expect(offlineStorageBudget({ quota: 1000, usage: 0 }, 850).available).toBe(50); });
  it("allows no new growth when safe capacity is already exhausted", () => { expect(offlineStorageBudget({ quota: 1000, usage: 950 }, 850).available).toBe(0); });
  it("does not invent unlimited capacity when estimates are unavailable", () => { expect(offlineStorageBudget(null, 600 * MiB)).toMatchObject({ budget: null, available: null, used: 600 * MiB }); });
});
