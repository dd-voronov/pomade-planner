// A signal's links (Pomade process/backlog "Signals"): the Triage dialog's lists and what it writes,
// and the chips a signal card shows. Links live on the signal — `problem:` and `solution:`, each one
// ID or a list, and `duplicate_of:`; a duplicate's links are copied from that signal once, at triage.

import { isOpen } from "./areas";
import { compareIds } from "./order";
import type { FieldWrite } from "./drop";
import type { Kind, SignalLinks, Ticket } from "./ticket";

/** A signal with no links. */
export const NO_LINKS: SignalLinks = { problems: [], solutions: [], duplicateOf: null };

/** The Triage dialog's two link lists. */
export type LinkTab = "problems" | "solutions";

/** The kinds each list offers. */
export const TAB_KINDS: Record<LinkTab, readonly Kind[]> = { problems: ["problem"], solutions: ["epic", "task"] };

const KIND_ORDER: Record<Kind, number> = { problem: 0, epic: 1, task: 2, signal: 3 };

/**
 * The tickets of `kinds`, one per ID, in list order: open ones first, closed ones (done, dropped,
 * parked; a signal triaged or dismissed) at the bottom; within each, by kind (epics before tasks),
 * then newest ID first. `except` is left out (a signal is never its own duplicate).
 */
export function linkCandidates(tickets: readonly Ticket[], kinds: readonly Kind[], except?: string): Ticket[] {
  const seen = new Set<string>();
  const unique = tickets.filter((t) => {
    if (!kinds.includes(t.kind) || t.id === except || seen.has(t.id)) return false;
    seen.add(t.id);
    return true;
  });
  return unique.sort((a, b) => Number(isOpen(b)) - Number(isOpen(a)) || KIND_ORDER[a.kind] - KIND_ORDER[b.kind] || compareIds(b.id, a.id));
}

/** `ids` with `id` added at the end, or removed when it is there. */
export function toggleId(ids: readonly string[], id: string): string[] {
  return ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id];
}

/** A link key's value as written: removed when there is none, one ID as a scalar, more as a list. */
function linkValue(ids: readonly string[]): string | string[] | null {
  if (ids.length === 0) return null;
  if (ids.length === 1) return ids[0] ?? null;
  return [...ids];
}

/** The field writes of a signal's links: `problem:`, `solution:` and `duplicate_of:`, each removed when empty. */
export function linkFields(links: SignalLinks): FieldWrite[] {
  return [
    { key: "problem", value: linkValue(links.problems) },
    { key: "solution", value: linkValue(links.solutions) },
    { key: "duplicate_of", value: links.duplicateOf },
  ];
}

/** Picking `duplicate` as what a signal duplicates: its ID, and a copy of its links, replacing the ones there were. */
export function copyDuplicate(duplicate: Ticket): SignalLinks {
  const links = duplicate.links ?? NO_LINKS;
  return { problems: [...links.problems], solutions: [...links.solutions], duplicateOf: duplicate.id };
}

/** Whether a signal links to anything (a duplicate alone is not a link). */
export function hasLinks(links: SignalLinks): boolean {
  return links.problems.length > 0 || links.solutions.length > 0;
}

export interface CardLink {
  id: string;
  /** A problem, or an epic or task (a solution). */
  role: "problem" | "solution";
}

/** The link chips a signal card shows — problems, then epics and tasks, at most `max` — and how many more there are ("+N"). */
export function cardLinks(links: SignalLinks, max = 3): { shown: CardLink[]; more: number } {
  const all: CardLink[] = [...links.problems.map((id) => ({ id, role: "problem" as const })), ...links.solutions.map((id) => ({ id, role: "solution" as const }))];
  return { shown: all.slice(0, max), more: Math.max(0, all.length - max) };
}
