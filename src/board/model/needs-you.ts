// "Needs you" ([[needs-you]]): what waits on the Owner in a backlog — tickets in `review` (any kind),
// signals the orchestrating session handed back (`needs-owner`) and signals in `new` — each group
// ordered by priority, then ID; the counts shown next to a project; which groups are folded, per
// project; and the Workspace panel's levels: the list of projects, every project at once, or one project.

import type { JsonValue } from "pomade-kit/protocol";

import { compareTickets } from "./order";
import type { Ticket } from "./ticket";

export interface NeedsYou {
  review: Ticket[];
  /** Signals in `needs-owner`: the session asks the Owner something. */
  needsOwner: Ticket[];
  /** Signals in `new`. */
  signals: Ticket[];
}

export function needsYou(tickets: readonly Ticket[]): NeedsYou {
  const signals = (status: string) => tickets.filter((t) => t.kind === "signal" && t.status === status).sort(compareTickets);
  return {
    review: tickets.filter((t) => t.status === "review").sort(compareTickets),
    needsOwner: signals("needs-owner"),
    signals: signals("new"),
  };
}

export function needsYouCount(n: NeedsYou): number {
  return n.review.length + n.needsOwner.length + n.signals.length;
}

export interface NeedsYouCounts {
  review: number;
  needsOwner: number;
  signals: number;
}

/** The counts of several backlogs together. */
export function needsYouCounts(list: readonly NeedsYou[]): NeedsYouCounts {
  return list.reduce<NeedsYouCounts>(
    (sum, n) => ({ review: sum.review + n.review.length, needsOwner: sum.needsOwner + n.needsOwner.length, signals: sum.signals + n.signals.length }),
    { review: 0, needsOwner: 0, signals: 0 },
  );
}

/** "3 in review", "1 signal needs you", "2 new signals" — the non-zero parts, in that order. */
export function needsYouParts({ review, needsOwner, signals }: NeedsYouCounts): string[] {
  const parts: string[] = [];
  if (review > 0) parts.push(`${review} in review`);
  if (needsOwner > 0) parts.push(needsOwner === 1 ? "1 signal needs you" : `${needsOwner} signals need you`);
  if (signals > 0) parts.push(`${signals} new signal${signals === 1 ? "" : "s"}`);
  return parts;
}

/** The panel's groups, in their order. */
export type GroupId = keyof NeedsYou;

export const GROUPS: readonly { id: GroupId; label: string }[] = [
  { id: "review", label: "In review" },
  { id: "needsOwner", label: "Signals need you" },
  { id: "signals", label: "New signals" },
];

/** Per project id, its folded groups — machine-local app state, one key for every project. */
export type Folds = Record<string, GroupId[]>;

export const FOLDS_KEY = "board.needs-you.folds";

const GROUP_IDS: readonly string[] = GROUPS.map((g) => g.id);

/** The stored folds; anything that is not a known group of a project is dropped. */
export function parseFolds(value: JsonValue | null): Folds {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return {};
  const folds: Folds = {};
  for (const [project, list] of Object.entries(value)) {
    if (!Array.isArray(list)) continue;
    const ids = [...new Set(list.filter((v): v is GroupId => typeof v === "string" && GROUP_IDS.includes(v)))];
    if (ids.length > 0) folds[project] = ids;
  }
  return folds;
}

export const serializeFolds = (folds: Folds): JsonValue => Object.fromEntries(Object.entries(folds).map(([project, ids]) => [project, [...ids]]));

export function isFolded(folds: Folds, projectId: string, group: GroupId): boolean {
  return folds[projectId]?.includes(group) ?? false;
}

/** `folds` with `group` of `projectId` folded (`folded`) or unfolded; a project with nothing folded leaves the map. */
export function setFolded(folds: Folds, projectId: string, group: GroupId, folded: boolean): Folds {
  const current = folds[projectId] ?? [];
  if (current.includes(group) === folded) return folds;
  const next = folded ? [...current, group] : current.filter((g) => g !== group);
  const rest = { ...folds };
  if (next.length > 0) rest[projectId] = next;
  else delete rest[projectId];
  return rest;
}

/** Where the Workspace panel is: on the list of projects, on every project's sections, or inside one project. */
export type Level = { kind: "list" } | { kind: "all" } | { kind: "project"; id: string };

export const LIST_LEVEL: Level = { kind: "list" };

/** The level to show: an opened project that is no longer among the workspace's projects falls back to the list. */
export function shownLevel(level: Level, projectIds: readonly string[]): Level {
  return level.kind === "project" && !projectIds.includes(level.id) ? LIST_LEVEL : level;
}

/** One project's part of the Workspace panel; `items` is `null` until its backlog has been read. */
export interface ProjectNeeds<P> {
  project: P;
  items: NeedsYou | null;
}

/** A project whose backlog has been read and holds something that waits. */
export interface WaitingProject<P> {
  project: P;
  items: NeedsYou;
}

/** The projects with something waiting, in the given order. */
export function waitingProjects<P>(projects: readonly ProjectNeeds<P>[]): WaitingProject<P>[] {
  return projects.filter((p): p is WaitingProject<P> => p.items !== null && needsYouCount(p.items) > 0);
}
