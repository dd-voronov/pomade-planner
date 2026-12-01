import { describe, expect, it } from "vitest";

import { t } from "./fixtures";
import { filterParents } from "./parents";
import { cardLinks, copyDuplicate, hasLinks, linkCandidates, linkFields, TAB_KINDS, toggleId } from "./signal-links";

const ids = (list: { id: string }[]) => list.map((x) => x.id);
const links = (problems: string[], solutions: string[] = [], duplicateOf: string | null = null) => ({ problems, solutions, duplicateOf });

const backlog = [
  t("P-3", { title: "Configurable card fields", status: "parked" }),
  t("P-12", { title: "Board edits are slow", status: "grooming" }),
  t("P-4", { title: "Card age", status: "backlog" }),
  t("P-6", { title: "Resolved", status: "done" }),
  t("P-7", { title: "Not a problem", status: "dropped" }),
  t("E-2", { title: "Board: create", status: "done", inDone: true }),
  t("E-14", { title: "Board: drag and scroll", status: "in-progress" }),
  t("T-30", { title: "Unreadable strip wraps", status: "planned" }),
  t("T-31", { title: "Board keeps its scroll", status: "backlog" }),
  t("T-9", { title: "Old fix", status: "dropped" }),
  t("S-9", { title: "Folded groups", status: "triaged" }),
  t("S-11", { title: "Reminder fired twice", status: "new" }),
  t("S-14", { title: "Cmd+click opened random files", status: "delegated", links: links(["P-15"], ["T-31"]) }),
  t("S-16", { title: "Scroll jumps", status: "new" }),
  t("S-2", { title: "Not real", status: "dismissed" }),
];

describe("linkCandidates", () => {
  it("problems: open first, then closed (done, dropped, parked) at the bottom; newest ID first in each", () => {
    expect(ids(linkCandidates(backlog, TAB_KINDS.problems))).toEqual(["P-12", "P-4", "P-7", "P-6", "P-3"]);
  });

  it("epics and tasks: open first — epics, then tasks, newest first — closed ones at the bottom", () => {
    expect(ids(linkCandidates(backlog, TAB_KINDS.solutions))).toEqual(["E-14", "T-31", "T-30", "E-2", "T-9"]);
  });

  it("signals for a duplicate: open ones first, triaged and dismissed ones at the bottom, the signal itself left out", () => {
    expect(ids(linkCandidates(backlog, ["signal"], "S-16"))).toEqual(["S-14", "S-11", "S-9", "S-2"]);
  });

  it("one entry per ID", () => {
    expect(ids(linkCandidates([t("P-1"), t("P-1", { path: "other.md" }), t("P-2")], ["problem"]))).toEqual(["P-2", "P-1"]);
  });

  it.each([
    ["board", ["E-14", "T-31", "E-2"]],
    ["t-3", ["T-31", "T-30"]],
    ["scroll board", ["E-14", "T-31"]],
    ["zzz", []],
  ])("type to filter by ID or title: %j → %j", (query, expected) => {
    expect(ids(filterParents(linkCandidates(backlog, TAB_KINDS.solutions), query))).toEqual(expected);
  });
});

describe("toggleId", () => {
  it("adds an ID at the end, or removes it", () => {
    expect(toggleId(["P-1"], "P-2")).toEqual(["P-1", "P-2"]);
    expect(toggleId(["P-1", "P-2"], "P-1")).toEqual(["P-2"]);
    expect(toggleId([], "P-1")).toEqual(["P-1"]);
  });
});

describe("linkFields", () => {
  it.each([
    [links([]), [null, null, null]],
    [links(["P-12"], ["T-31"]), ["P-12", "T-31", null]],
    [links(["P-12", "P-4"], ["E-14", "T-31"], "S-14"), [["P-12", "P-4"], ["E-14", "T-31"], "S-14"]],
    [links([], [], "S-14"), [null, null, "S-14"]],
  ])("%j → problem, solution, duplicate_of %j (none removed, one a scalar, more a list)", (value, [problem, solution, duplicateOf]) => {
    expect(linkFields(value)).toEqual([
      { key: "problem", value: problem },
      { key: "solution", value: solution },
      { key: "duplicate_of", value: duplicateOf },
    ]);
  });
});

describe("copyDuplicate", () => {
  it("names the signal and copies its links, replacing what there was", () => {
    const s14 = backlog.find((x) => x.id === "S-14");
    if (!s14) throw new Error("S-14");
    const copy = copyDuplicate(s14);
    expect(copy).toEqual(links(["P-15"], ["T-31"], "S-14"));
    copy.problems.push("P-4");
    expect(s14.links?.problems).toEqual(["P-15"]);
  });

  it("a signal with no links copies none", () => {
    expect(copyDuplicate(t("S-11", { links: links([]) }))).toEqual(links([], [], "S-11"));
  });
});

describe("hasLinks", () => {
  it("a duplicate alone is not a link", () => {
    expect(hasLinks(links([], [], "S-14"))).toBe(false);
    expect(hasLinks(links([], ["T-1"]))).toBe(true);
  });
});

describe("cardLinks", () => {
  it.each([
    [links([]), [], 0],
    [links(["P-1"], ["T-1"]), ["P-1", "T-1"], 0],
    [links(["P-1", "P-2", "P-3"]), ["P-1", "P-2", "P-3"], 0],
    [links(["P-1", "P-2", "P-3"], ["T-1", "T-2"]), ["P-1", "P-2", "P-3"], 2],
    [links(["P-1"], ["E-1", "T-1", "T-2"]), ["P-1", "E-1", "T-1"], 1],
  ])("%j shows %j and +%d", (value, shown, more) => {
    const result = cardLinks(value);
    expect(result.shown.map((l) => l.id)).toEqual(shown);
    expect(result.more).toBe(more);
  });

  it("problems are the problem chip, epics and tasks the solution chip", () => {
    expect(cardLinks(links(["P-1"], ["T-1"])).shown).toEqual([
      { id: "P-1", role: "problem" },
      { id: "T-1", role: "solution" },
    ]);
  });
});
