// The Board's areas as data ([[convention-areas-columns]] "Areas and columns"): area → kinds → columns, and which kinds each column
// takes. The Board renders whatever mapping it is given.

import { compareTickets } from "./order";
import type { Kind, Ticket } from "./ticket";

export interface ColumnDef {
  /** The `status:` value the column holds. */
  status: string;
  label: string;
  /** The kinds the convention lets sit in this column; a drop of any other kind is refused. */
  kinds: readonly Kind[];
  /**
   * `main`: a column in the area's order, open unless `startsCollapsed`. `side`: after every `main`
   * one, collapsed until opened (dropped, parked). Any column collapses and expands either way.
   */
  placement: "main" | "side";
  startsCollapsed: boolean;
  /** Why the column refuses every drop, whatever the kind: only someone outside the Board moves tickets there. `null`: drops follow `kinds`. */
  dropRefusal: string | null;
}

export interface AreaDef {
  id: string;
  label: string;
  kinds: readonly Kind[];
  /** Left to right; `side` columns after every `main` one. */
  columns: readonly ColumnDef[];
  /**
   * Where a ticket is created: from the **+** of a column (`column`), or only from one "+ New …"
   * button in the board's header (`header`), which creates in `createTarget`.
   */
  create: "column" | "header";
}

const column = (status: string, label: string, kinds: readonly Kind[], placement: ColumnDef["placement"] = "main", startsCollapsed = placement === "side", dropRefusal: string | null = null): ColumnDef => ({
  status,
  label,
  kinds,
  placement,
  startsCollapsed,
  dropRefusal,
});

const S: readonly Kind[] = ["signal"];

/** The drag overlay's refusal over Needs you: the orchestrating session hands a signal back there, never the Owner. */
export const NEEDS_OWNER_REFUSAL = "Only the session moves a signal to Needs you";
const P: readonly Kind[] = ["problem"];
const ET: readonly Kind[] = ["epic", "task"];

/**
 * The default mapping, after [[convention-areas-columns]] "Convention": a signal is new, on hold,
 * delegated (the orchestrating session triages it) or needs-owner (the session hands it back with
 * a question — "Needs you", which only the session moves a signal into), then triaged or dismissed;
 * signals are created only from the header's "+ New signal", always as new; a problem runs backlog → grooming → planned →
 * delivering → review → reviewed → done, or dropped / parked; an epic planned → in-progress →
 * review → reviewed → done, or dropped / parked; a task (backlog →) planned → in-progress → review →
 * reviewed → done, or dropped. `reviewed` is the Owner's hand-back: a ticket leaves `review` for it
 * once the Owner is finished with it.
 */
export const DEFAULT_AREAS: readonly AreaDef[] = [
  {
    id: "signals",
    label: "Signals",
    kinds: S,
    columns: [
      column("new", "New", S),
      column("delegated", "Delegated", S),
      column("needs-owner", "Needs you", S, "main", false, NEEDS_OWNER_REFUSAL),
      column("triaged", "Triaged", S),
      column("on-hold", "On hold", S, "side"),
      column("dismissed", "Dismissed", S, "side"),
    ],
    create: "header",
  },
  {
    id: "problems",
    label: "Problems",
    kinds: P,
    columns: [
      column("backlog", "Backlog", P),
      column("grooming", "Grooming", P),
      column("planned", "Planned", P),
      column("delivering", "Delivering", P),
      column("review", "Review", P),
      column("reviewed", "Reviewed", P),
      column("done", "Done", P, "main", true),
      column("dropped", "Dropped", P, "side"),
      column("parked", "Parked", P, "side"),
    ],
    create: "column",
  },
  {
    id: "solutions",
    label: "Solutions",
    kinds: ET,
    columns: [
      column("backlog", "Backlog", ["task"]),
      column("planned", "Planned", ET),
      column("in-progress", "In progress", ET),
      column("review", "Review", ET),
      column("reviewed", "Reviewed", ET),
      column("done", "Done", ET, "main", true),
      column("dropped", "Dropped", ET, "side"),
      column("parked", "Parked", ["epic"], "side"),
    ],
    create: "column",
  },
];

/** The area a board opens on until the user picks another ([[convention-areas-columns]] "Areas and columns"); the first area when the mapping has no such area. */
export const DEFAULT_AREA_ID = "problems";

export function defaultAreaId(areas: readonly AreaDef[]): string {
  return areas.some((a) => a.id === DEFAULT_AREA_ID) ? DEFAULT_AREA_ID : (areas[0]?.id ?? "");
}

/** Statuses that close a ticket: it no longer counts as open. A signal is closed once triaged or dismissed; on hold, delegated and needs-owner are open. */
export const CLOSED_STATUSES: readonly string[] = ["done", "dropped", "parked", "triaged", "dismissed"];

/** Whether a ticket still counts as open. */
export function isOpen(ticket: Ticket): boolean {
  return !(ticket.status !== null && CLOSED_STATUSES.includes(ticket.status));
}

const KIND_PLURAL: Record<Kind, string> = { problem: "Problems", epic: "Epics", task: "Tasks", signal: "Signals" };

/** The area a kind is shown in, or `null` when no area shows it. */
export function areaOf(areas: readonly AreaDef[], kind: Kind): AreaDef | null {
  return areas.find((a) => a.kinds.includes(kind)) ?? null;
}

/** Whether a drop may put a ticket of `kind` into `column`. */
export function canTake(column: ColumnDef, kind: Kind): boolean {
  return column.dropRefusal === null && column.kinds.includes(kind);
}

/** Why `column` refuses a drop of `kind` — "Tasks can't be in Parked", or the column's own `dropRefusal`. */
export function refusalText(column: ColumnDef, kind: Kind): string {
  return column.dropRefusal ?? `${KIND_PLURAL[kind]} can't be in ${column.label}`;
}

export interface BoardColumn {
  def: ColumnDef;
  /** In column order (`compareTickets`). */
  cards: Ticket[];
}

/** A ticket of the area whose status has no column there: shown in the Unreadable strip, never dropped. */
export interface Misfit {
  ticket: Ticket;
  reason: string;
}

export interface AreaBoard {
  columns: BoardColumn[];
  misfits: Misfit[];
}

/**
 * The area's columns with their cards. A ticket sits in the column of its status whenever the area
 * has one — even a column its kind can't be dropped into (the file is the truth); a ticket with no
 * status, or one the area has no column for, is a misfit.
 */
export function buildArea(area: AreaDef, tickets: readonly Ticket[]): AreaBoard {
  const byStatus = new Map<string, Ticket[]>(area.columns.map((c) => [c.status, []]));
  const misfits: Misfit[] = [];
  for (const ticket of tickets) {
    if (!area.kinds.includes(ticket.kind)) continue;
    const cards = ticket.status === null ? undefined : byStatus.get(ticket.status);
    if (cards) cards.push(ticket);
    else misfits.push({ ticket, reason: ticket.status === null ? "no status" : `status “${ticket.status}” has no column` });
  }
  misfits.sort((a, b) => compareTickets(a.ticket, b.ticket));
  return {
    columns: area.columns.map((def) => ({ def, cards: (byStatus.get(def.status) ?? []).sort(compareTickets) })),
    misfits,
  };
}

/** Tickets shown on the board that are still open (status not done, dropped or parked). */
export function countOpen(areas: readonly AreaDef[], tickets: readonly Ticket[]): number {
  return tickets.filter((t) => areaOf(areas, t.kind) !== null && isOpen(t)).length;
}

/**
 * Where an area's "+ New …" call to action (and a `header` area's button) creates: the first column
 * that takes the area's first kind ("+ New signal" → New, "+ New problem" → Backlog, "+ New epic" → Planned).
 */
export function createTarget(area: AreaDef): { column: ColumnDef; kind: Kind } | null {
  const kind = area.kinds[0];
  if (kind === undefined) return null;
  const target = area.columns.find((c) => c.placement === "main" && c.kinds.includes(kind));
  return target ? { column: target, kind } : null;
}

/** The kinds a create from `column` offers: the area's kinds the column takes, in the area's order. */
export function creatableKinds(area: AreaDef, column: ColumnDef): Kind[] {
  return area.kinds.filter((k) => column.kinds.includes(k));
}

/** How many of the tickets each area shows, by area id. */
export function countByArea(areas: readonly AreaDef[], tickets: readonly Ticket[]): Record<string, number> {
  const counts: Record<string, number> = Object.fromEntries(areas.map((a) => [a.id, 0]));
  for (const t of tickets) {
    const area = areaOf(areas, t.kind);
    if (area) counts[area.id] = (counts[area.id] ?? 0) + 1;
  }
  return counts;
}
