import { describe, expect, it } from "vitest";

import { t } from "./fixtures";
import { GROUPS, isFolded, LIST_LEVEL, needsYou, needsYouCount, needsYouCounts, needsYouParts, parseFolds, serializeFolds, setFolded, shownLevel, waitingProjects, type Level } from "./needs-you";

describe("needsYou", () => {
  const tickets = [
    t("E-17", { status: "review", priority: "P1" }),
    t("P-5", { status: "review", priority: "P2" }),
    t("E-2", { status: "review", priority: "P0" }),
    t("T-9", { status: "review" }),
    t("E-3", { status: "review", priority: "P1" }),
    t("E-4", { status: "in-progress" }),
    t("S-2", { status: "new", priority: "P3" }),
    t("S-1", { status: "new" }),
    t("S-3", { status: "new", priority: "P0" }),
    t("S-4", { status: "triaged" }),
    t("S-5", { status: "dismissed" }),
    t("S-6", { status: "needs-owner", priority: "P2" }),
    t("S-7", { status: "on-hold", priority: "P0" }),
    t("S-8", { status: "delegated", priority: "P0" }),
    t("S-9", { status: "needs-owner", priority: "P1" }),
    t("P-8", { status: "needs-owner" }),
    t("P-6", { status: "new" }),
    t("E-10", { status: "done", inDone: true }),
    t("P-7", { status: "reviewed", priority: "P0" }),
    t("E-11", { status: "reviewed", priority: "P0" }),
    t("T-12", { status: "reviewed", priority: "P0" }),
  ];

  it("review: any kind in review, by priority then ID", () => {
    expect(needsYou(tickets).review.map((x) => x.id)).toEqual(["E-2", "E-3", "E-17", "P-5", "T-9"]);
  });

  it("leaves reviewed tickets of every kind out: they wait for the session, not the Owner", () => {
    const { review, needsOwner, signals } = needsYou(tickets);
    expect([...review, ...needsOwner, ...signals].filter((x) => x.status === "reviewed")).toEqual([]);
    expect(needsYou([t("P-7", { status: "reviewed" }), t("E-11", { status: "reviewed" }), t("T-12", { status: "reviewed" })])).toEqual({ review: [], needsOwner: [], signals: [] });
  });

  it("signals: only signals in new, by priority then ID", () => {
    expect(needsYou(tickets).signals.map((x) => x.id)).toEqual(["S-3", "S-2", "S-1"]);
  });

  it("needsOwner: only signals in needs-owner, by priority then ID", () => {
    expect(needsYou(tickets).needsOwner.map((x) => x.id)).toEqual(["S-9", "S-6"]);
  });

  it("leaves on-hold and delegated signals out: the Owner set them aside or handed them over", () => {
    const { review, needsOwner, signals } = needsYou(tickets);
    expect([...review, ...needsOwner, ...signals].filter((x) => x.status === "on-hold" || x.status === "delegated")).toEqual([]);
  });

  it("the groups are In review · Signals need you · New signals", () => {
    expect(GROUPS.map((g) => [g.id, g.label])).toEqual([
      ["review", "In review"],
      ["needsOwner", "Signals need you"],
      ["signals", "New signals"],
    ]);
  });

  it("counts every group", () => {
    expect(needsYouCount(needsYou(tickets))).toBe(10);
    expect(needsYouCount(needsYou([]))).toBe(0);
  });
});

const n = (review: number, signals: number, needsOwner = 0) => ({
  review: Array.from({ length: review }, (_, i) => t(`E-${i}`, { status: "review" })),
  needsOwner: Array.from({ length: needsOwner }, (_, i) => t(`S-${100 + i}`, { status: "needs-owner" })),
  signals: Array.from({ length: signals }, (_, i) => t(`S-${i}`, { status: "new" })),
});

describe("needsYouParts", () => {
  it.each([
    [0, 0, 0, []],
    [3, 0, 0, ["3 in review"]],
    [0, 0, 1, ["1 new signal"]],
    [0, 0, 2, ["2 new signals"]],
    [0, 1, 0, ["1 signal needs you"]],
    [0, 2, 0, ["2 signals need you"]],
    [1, 1, 2, ["1 in review", "1 signal needs you", "2 new signals"]],
    [12, 3, 30, ["12 in review", "3 signals need you", "30 new signals"]],
  ])("%d in review, %d need you, %d new → %j", (review, needsOwner, signals, parts) => {
    expect(needsYouParts({ review, needsOwner, signals })).toEqual(parts);
  });
});

describe("needsYouCounts", () => {
  it("adds each group across backlogs", () => {
    expect(needsYouCounts([n(2, 1, 1), n(0, 0), n(3, 4, 2)])).toEqual({ review: 5, needsOwner: 3, signals: 5 });
  });

  it("is zero for no backlog and for one backlog its own counts", () => {
    expect(needsYouCounts([])).toEqual({ review: 0, needsOwner: 0, signals: 0 });
    expect(needsYouCounts([n(1, 0)])).toEqual({ review: 1, needsOwner: 0, signals: 0 });
  });
});

describe("folds", () => {
  it("fold and unfold a group per project; a project with nothing folded leaves the map", () => {
    const one = setFolded({}, "alpha", "signals", true);
    expect(one).toEqual({ alpha: ["signals"] });
    expect(isFolded(one, "alpha", "signals")).toBe(true);
    expect(isFolded(one, "delta", "signals")).toBe(false);
    expect(isFolded(one, "alpha", "review")).toBe(false);
    const two = setFolded(one, "alpha", "review", true);
    expect(two).toEqual({ alpha: ["signals", "review"] });
    expect(setFolded(two, "alpha", "review", true)).toBe(two);
    expect(setFolded(setFolded(two, "alpha", "review", false), "alpha", "signals", false)).toEqual({});
  });

  it("round-trips, and drops what isn't a known group of a project", () => {
    const folds = { alpha: ["signals" as const], delta: ["review" as const, "needsOwner" as const] };
    expect(parseFolds(serializeFolds(folds))).toEqual(folds);
    expect(parseFolds({ alpha: ["signals", "signals", "bogus", 3], beta: "review", gamma: [] })).toEqual({ alpha: ["signals"] });
    expect(parseFolds(null)).toEqual({});
    expect(parseFolds(["alpha"])).toEqual({});
  });
});

describe("waitingProjects", () => {
  const projects = [
    { project: "alpha", items: n(2, 1) },
    { project: "beta", items: null },
    { project: "gamma", items: n(0, 0) },
    { project: "delta", items: n(0, 3) },
    { project: "zeta", items: n(0, 0, 1) },
    { project: "scale", items: n(1, 0) },
  ];

  it("keeps the projects with something waiting, in the given order", () => {
    expect(waitingProjects(projects).map((p) => p.project)).toEqual(["alpha", "delta", "zeta", "scale"]);
  });

  it("leaves out a backlog not read yet and one with nothing", () => {
    expect(waitingProjects([{ project: "beta", items: null }, { project: "gamma", items: n(0, 0) }])).toEqual([]);
    expect(waitingProjects([])).toEqual([]);
  });
});

describe("shownLevel", () => {
  const ids = ["alpha", "delta"];
  const project = (id: string): Level => ({ kind: "project", id });

  it("keeps the list and every project's sections whatever the projects are", () => {
    expect(shownLevel(LIST_LEVEL, [])).toEqual({ kind: "list" });
    expect(shownLevel({ kind: "all" }, [])).toEqual({ kind: "all" });
    expect(shownLevel({ kind: "all" }, ids)).toEqual({ kind: "all" });
  });

  it("keeps an opened project while it is among the projects", () => {
    expect(shownLevel(project("delta"), ids)).toEqual(project("delta"));
  });

  it("falls back to the list when the opened project is gone", () => {
    expect(shownLevel(project("gamma"), ids)).toEqual({ kind: "list" });
    expect(shownLevel(project("alpha"), [])).toEqual({ kind: "list" });
  });

  it("a project whose id is “all” or “list” is a project", () => {
    expect(shownLevel(project("all"), ["all"])).toEqual(project("all"));
    expect(shownLevel(project("list"), ids)).toEqual({ kind: "list" });
  });
});
