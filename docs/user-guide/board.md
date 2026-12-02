---
doc: docs/user-guide/board.md
audience: users
holds: using the Board — the backlog location, areas and columns, dragging, the card popover, creating tickets, triaging signals in the Triage dialog, Needs you
kind: reference
---

# Board

[← User guide](index.md)

The Board is a kanban over a project's backlog folder: each ticket is one Markdown file whose
frontmatter carries `kind:` and `status:`. The Board icon fills the side panel with **Needs you**
and opens no tab; the panel header's **Open Board in tab** opens (or focuses) the active project's
Board tab. The board updates within about a second of any file change.

A backlog holds four kinds of ticket: a **signal** is something noticed, not yet analysed; a
**problem** is a pain, an idea or an open question; an **epic** is a piece of the solution that can
be shipped and tried by itself; a **task** is one unit of work, in an epic or on its own. None of
them needs the others. The file format is in [Files and format](files-and-format.md#tickets).

- [Where the backlog is](#where-the-backlog-is)
- [Areas and columns](#areas-and-columns)
- [Cards](#cards)
- [Dragging: changing a status](#dragging-changing-a-status)
- [The card popover: priority, parent or links](#the-card-popover-priority-parent-or-links)
- [Creating tickets](#creating-tickets)
- [Triaging signals](#triaging-signals)
- [Needs you](#needs-you)
- [At Workspace: the project list](#at-workspace-the-project-list)

## Where the backlog is

- The Board tab always shows the **active project**: switch projects in Pomade and the board
  switches too. Area and column state are remembered per project.
- It looks in `private/roadmap/` under the project's root — the workspace's default folder — and
  reads that folder and its `done/` sub-folder, not deeper.
- **⚙ Settings** (the header's gear, right of **⋯**; at Workspace, beside "Choose a project") opens
  the settings page: change the default for the whole workspace, or give any project a folder of
  its own, whichever project is open ([settings](settings.md#board)).
- No backlog there: **"No backlog found"** with **Choose backlog folder** — a folder picker limited
  to the project. The chosen folder is kept for that project, relative to its root.
- Later: the tab's **⋯** (Board settings) → **Change backlog folder…**, or the project's row on
  the settings page — the same value.
- While the folder is missing the Board keeps watching, so a backlog folder created, moved in or
  checked out later loads the board by itself.
- Files without a known `kind:` (`BACKLOG.md`, `PLAN.md`, lists) are ignored. The Board never
  edits them.

The header shows the backlog folder (`private/roadmap`) at the right, then — on Signals — **+ New
signal**, then **⋯** and **⚙**.

## Areas and columns

The switcher at the top picks an area; areas never mix. Each tab shows the area's ticket count
(done ones included). A board opens on **Problems** until you pick another area.

| Area | Kinds | Columns | Collapsed at the side |
|---|---|---|---|
| **Signals** | signal | New · Delegated · Needs you · Triaged | On hold · Dismissed |
| **Problems** | problem | Backlog · Grooming · Planned · Delivering · Review · Reviewed · Done | Dropped · Parked |
| **Solutions** | epic, task | Backlog · Planned · In progress · Review · Reviewed · Done | Dropped · Parked |

- Any column collapses from the ‹ in its header, to keep the board narrow: it becomes a narrow strip
  with its label and count, in the same place among the others — click it to expand. You can still
  drop a card on a collapsed column. **Done** starts collapsed; Dropped, Parked, On hold and
  Dismissed start collapsed at the right. The board remembers, per project and area, which columns
  you collapsed or expanded.
- A kind can only be dropped where the convention allows it: on Solutions, **Backlog** takes tasks
  only and **Parked** epics only; **Review** and **Reviewed** take both.
- **Signals:** a signal is raised in **New**. **On hold** — its triage waits on something outside;
  **Delegated** — the orchestrating session triages it; **Needs you** — the session handed it back
  with a question for you (`status: needs-owner`). Only the session moves a signal into Needs you: a
  drop there is refused ("Only the session moves a signal to Needs you"); drag it out as usual.
- **Review** holds what waits for you; **Reviewed** is where you hand a ticket back. Drag a card
  from Review to Reviewed when you are finished with it: its file gets `status: reviewed`, it leaves
  [Needs you](#needs-you), and it still counts as open.
- A ticket always sits in the column of its `status:`, even one its kind couldn't be dropped into
  (the file is the truth).
- **Order** in a column: priority (P0 first, none last), then ID.
- An area with no tickets shows "No signals yet" (or problems, solutions) and a button:
  **+ New signal** (creates in New), **+ New problem** (Backlog), **+ New epic** (Planned).

**Unreadable strip** above the columns: ticket-named files (`P-`, `E-`, `T-`, `S-NNN-….md`) whose
frontmatter can't be parsed ("can't read — open to fix"), and tickets of this area with no status or
a status with no column ("status “wip” has no column — open to fix"). Click one to open the file.

## Cards

| Card shows | |
|---|---|
| kind badge | P (problem), E (epic), T (task), S (signal) |
| ID, title, priority | priority P0–P3, coloured by level |
| reporter | who raised it (`reporter:`), quiet, before the priority: `user`; ✦ `claude` when an agent filed it on its own; nothing when the file has none |
| parent chip | a task's epic (`E-017`) on Solutions |
| link chips | a signal's links: "= S-007" first when it duplicates a signal, then its problems (violet) and its epics and tasks (blue), at most three, then "+N" |
| source | a signal's "from session-2026-11-09" |

On Solutions, epic cards are wider and tinted; task cards are inset. Click "= S-007" on a signal
card to open that signal's file instead of the card's.

**Click** a card (or Enter on a focused one) to open its file in a Pomade editor tab, in the board's
project. Title, body and every other field are edited there.

## Dragging: changing a status

Drag a card to another column. The Board writes two frontmatter lines — `status:` and
`updated: <today>` — and leaves every other byte alone.

- While dragging, columns the kind can't take are dimmed and the card says why: "Epics can't be in
  Backlog". A drop there is refused.
- **Done moves the file:** an epic or task dropped on Done moves into `done/` (created if missing);
  dragged out of Done it moves back. Problems and signals never move. Turn this off per backlog:
  **⋯ → Move done epics and tasks to `done/`** (on by default).
- **Never over a newer file:** if the file changed since the board read it, nothing is written and
  the card says "Changed on disk since the board read it — not saved. The card shows the file as it
  is now." Drag again.
- Other failures show on the card ("Couldn't save: permission denied.", "Status saved, but not
  moved: … already exists."); nothing is retried. A failed move opens the target column to show the
  card.
- Keyboard: Tab to a card, **Space** lifts it, **← →** move it a column, **Space** or **Enter** drops,
  **Esc** cancels.

## The card popover: priority, parent or links

Right-click a card (or the context-menu key, or Shift+F10 on a focused card); rest the pointer on a card for a second and its tooltip lists these keys. Its head shows the ID,
the title and the reporter.

- **Priority** — P0 · P1 · P2 · P3.
- **Parent** — an epic's problem (`problem:`), a task's epic (`epic:`). Problems have none.
  **No epic** / **No problem** removes the key.
- **Links** (a signal) — shown read-only, "None" when it has none; set them by
  [triaging](#triaging-signals).

Each pick is written at once (that key and `updated:`), with the same "never over a newer file"
check. The popover stays open for the next change; Esc or a click outside closes it.

**Parent list:** a search field over "No …", then open candidates, then closed ones (done, dropped,
parked, marked with their status), newest ID first. Typing filters by ID and title (every word must
match).

## Creating tickets

On Problems and Solutions, **+** in an open column's header (tooltip "New task in Planned", "New
epic or task in Planned") opens a form under it. On Signals the columns have no **+**: **+ New
signal** at the top right of the header opens the form, and the signal lands in **New**. The
form's head shows the ID it will take and the column: "T-014 · Planned".

| Field | |
|---|---|
| **Kind** | Epic / Task where the column takes both; fixed elsewhere |
| **Title** | required |
| **Problem** / **Epic** | optional parent of an epic or a task; typing picks the first match, ↑ ↓ move |
| **Problem** / **Solution** | signals only; optional — one problem, and one epic or task the signal leads to; open ones first |
| **Priority** | P0–P3, default P2 |
| **Source** | signals only; optional — empty, no `source:` is written |

A signal's form has Title, Problem, Solution, Priority and Source. A picked problem is written as
`problem:`, a picked solution as `solution:`, and the card shows them as chips; "No problem" and
"No solution" write nothing. More links are added when you triage it.
Enter (from any field) or **Create task** creates; Esc or **Cancel** closes and focus returns to
the button that opened it. The new file opens in an editor tab; its card appears with the next read.

- **ID:** the highest number of that kind's prefix (`P`, `E`, `T`, `S`) among the backlog folder's
  and `done/`'s files — by file name and by `id:` — plus one, zero-padded to 3 (`T-999` → `T-1000`).
  IDs are never reused and gaps never filled. Re-checked when the file is written.
- **File:** `<ID>-<slug>.md` — the title lowercased, words joined by `-`, accents folded, at most 60
  characters. An epic or task created in Done goes into `done/` (while the move setting is on).
- **Reporter:** every new ticket gets `reporter:` from the Board's setting, `Owner` out of the
  box. Change it: **⚙ Settings → New tickets → Reporter**, type the handle (no spaces), Enter.
  Left empty, it goes back to `Owner`. The setting is workspace-wide
  ([settings](settings.md#board)).
- **Text:** see [Files and format › Tickets](files-and-format.md#tickets).

## Triaging signals

Dropping a signal on **Triaged** opens the **Triage dialog** under the Triaged header: "Triage
S-016" with the signal's ID and title, filled with the links it already has.

- **Links** — what the signal bears on, any number or none: the chosen ones as chips with ×, then a
  search list with two tabs, **Problems** and **Epics & tasks**. Open items come first; done,
  dropped and parked ones are dimmed at the bottom with their status. Type to filter by ID or
  title; ↑ ↓ move, a click or **Enter** toggles the ✓.
- **Duplicate of a signal…** — pick the signal this one repeats (open ones first, triaged and
  dismissed ones dimmed). Its chip shows with its title, and its problems, epics and tasks replace
  your links once ("Copied from S-014 once. Edit freely — S-014 stays as it is."); edit them freely.
  × on its chip removes the duplicate and keeps the links. **Esc** in that list goes back.
- **Triage without links** (nothing linked) or **Triage** writes `status: triaged`, `problem:` and
  `solution:` — one ID, or a list like `[P-012, P-014]`; the key removed when there is none —
  `duplicate_of:` when set, and `updated:`, with the usual "never over a newer file" check. The
  other signal's file is never touched.
- **Cancel**, **Esc** or a click outside puts the card back; nothing is written.

## Needs you

The Board icon's side panel. Its header, "Needs you", holds **Open Board in tab**, which opens the
Board tab on the active project (at Workspace, on the project list); the groups scroll under it.
Inside a project, three groups: **In review** (tickets of any kind
with `status: review`), **Signals need you** (signals the session handed back, `status:
needs-owner`) and **New signals** (`status: new`), each by priority then ID. Signals on hold or
delegated are not listed. Empty groups are left out; with nothing at all: "Nothing needs you". A ticket you moved to **Reviewed** is not listed. A row shows kind badge, ID, priority and title; click
it to open the ticket in an editor tab. It follows the active project and updates within about a
second. A project without a backlog folder: "No backlog found … Choose one on its Board."

Click a group's title to fold its rows; the title keeps the count. Folds are kept per project —
the same in its panel and in its section at Workspace — and stay after a restart.

**At Workspace** the panel has three levels:

1. **The list** (where it opens) — **All projects** with the total, then every project with
   something waiting, in sidebar order with its group and counts ("1 in review · 1 signal needs
   you · 2 new signals").
   Projects with nothing waiting or no backlog are left out.
2. **A project** — click its row: that project's groups.
3. **All projects** — every project's groups, one section per project.

An opened level starts with a back row naming it; click it to return to the list. Opening a ticket
switches Pomade to its project, and the panel becomes that project's. The panel is on the list each
time you come back to Workspace.

## At Workspace: the project list

With no active project the Board tab shows **"Choose a project"**: every project whose backlog
resolves, in sidebar order with its group, each with its open count (not done, dropped, parked,
triaged or dismissed — a reviewed ticket is open, and so is a signal on hold, delegated or in
Needs you) and what needs you — "14 open · 2 in review · 1 signal needs you · 1 new signal". Counts are live; a project removed from the workspace leaves the list at once. Click a
project to open its board.
