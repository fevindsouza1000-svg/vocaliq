import { describe, it, expect } from "vitest";
import { mergeSnapshots, clientInfo, type Snapshot } from "../merge";
import type { UserProfile } from "@/lib/profile/types";

const prof = (updatedAt: string, name: string) => ({ displayName: name, updatedAt }) as UserProfile;
const empty: Snapshot = { profile: null, assessments: [], results: [], practice: [] };

describe("mergeSnapshots", () => {
  it("keeps the newer profile and the union of records", () => {
    const local: Snapshot = {
      profile: prof("2026-12-20T10:00:00Z", "new"),
      assessments: [{ id: "a2", startedAt: "2026-12-20" } as never],
      results: [{ id: "r1", createdAt: "2026-12-01" } as never],
      practice: [{ date: "2026-12-20", exerciseId: "x", seconds: 60, completedAt: "2026-12-20T09:00:00Z" }],
    };
    const remote: Snapshot = {
      profile: prof("2026-12-19T10:00:00Z", "old"),
      assessments: [{ id: "a1", startedAt: "2026-12-10" } as never, { id: "a2", startedAt: "2026-12-20" } as never],
      results: [{ id: "r0", createdAt: "2026-11-01" } as never],
      practice: [
        { date: "2026-12-20", exerciseId: "x", seconds: 60, completedAt: "2026-12-20T09:00:00Z" },
        { date: "2026-12-18", exerciseId: "y", seconds: 120, completedAt: "2026-12-18T09:00:00Z" },
      ],
    };
    const m = mergeSnapshots(local, remote);
    expect(m.profile!.displayName).toBe("new");
    expect(m.assessments.map((a) => a.id)).toEqual(["a1", "a2"]);
    expect(m.results.map((r) => r.id)).toEqual(["r0", "r1"]);
    expect(m.practice).toHaveLength(2);
  });
  it("takes whichever side has data on first sign-in", () => {
    const remote = { ...empty, profile: prof("2026-12-01T00:00:00Z", "cloud") };
    expect(mergeSnapshots(empty, remote).profile!.displayName).toBe("cloud");
    expect(mergeSnapshots(remote, empty).profile!.displayName).toBe("cloud");
  });
});

describe("clientInfo", () => {
  it("reports only coarse browser/OS", () => {
    expect(clientInfo("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1")).toEqual({ browser: "Safari", os: "iOS", app: "1.0" });
    expect(clientInfo("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/140.0 Safari/537.36 Edg/140.0").browser).toBe("Edge");
  });
});
