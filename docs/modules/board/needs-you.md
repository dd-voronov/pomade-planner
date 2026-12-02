---
doc: docs/modules/board/needs-you.md
audience: engineers, product
holds: tickets in review, signals that need you and new signals for the active project, groups that fold per project, and the three-level panel at Workspace
kind: reference
---

# "Needs you" — what waits on the user, in the side panel

**Module:** `board` · **UI:** the side panel of the Board strip icon · **Code:**
`src/board/NeedsYouPanel.tsx`, `src/core/OpenInTab.tsx`, `src/board/NeedsYouWorkspace.tsx`, `src/board/NeedsYouGroups.tsx`,
`src/board/model/needs-you.ts`, `src/core/app-state.ts`, `src/board/useBoardData.ts` · **e2e:** `board-manage-fake.spec.ts`,
`board-needs-you-fake.spec.ts`, `board-signals-fake.spec.ts`, `pomade-board-manage.spec.ts`, `pomade-board-needs-you.spec.ts`,
`pomade-project-removed.spec.ts` · **Unit:** `src/board/model/needs-you.test.ts` · **Contract:**
`../Pomade/docs/HOST-API.md` §1 `strip` (`action: "panel"`, `route: "needs-you"`)

## What it does

The Board icon fills the side panel with "Needs you" and opens no tab (`strip` action `panel`).
The panel's header (`ny-header`, the Planner panel's metrics) holds the title and **Open Board in
tab** (`OpenAppInTabButton`, `data-testid` `board-open-tab`, tip and accessible name "Open Board in tab"),
which opens or focuses the Board tab (`tabs.openApp` at `ROUTES.board`) on the active project — at
Workspace on the project chooser ([[backlog-location]] "At Workspace: the project chooser"). The
header stays while the content under it scrolls. Under it: the tickets
waiting on the user's review, the signals the orchestrating session handed back with a question,
and the signals not yet looked at — for the active project, or across the workspace at Workspace. It is live, so it doubles as an inbox.

## Inside a project

`needsYou(tickets)`, three groups in this order (`GROUPS`): **In review** — tickets in `review`, any
kind (a problem, an epic or a task); **Signals need you** — signals in `needs-owner` (`needsOwner`);
**New signals** — signals in `new`. Each is ordered by priority then ID (`compareTickets`); a group
with nothing is left out, and with nothing at all the panel says "Nothing needs you" ("No tickets in
review and no signals waiting for you in <project>.", `nothingText`). Signals on hold or delegated
are not listed. A ticket in `reviewed` is not
listed: the Owner handed it back, so it waits on the orchestrating session
([[convention-areas-columns]] "Areas and columns") — a card moved from Review to Reviewed leaves the
panel and the "in review" counts, and stays in the open count. A project without a backlog folder
says so ("No backlog found"). A row shows kind badge, ID, priority and title; a click opens the
ticket in an editor tab of its project. The panel follows the active project and updates within ~1 s
of any file change ([[file-model]] "Live from disk").

## Folding groups

A group's title is a button with a fold chevron (tooltip "Fold new signals" / "Show new signals");
a click folds or unfolds its rows, and a folded group keeps its title and count. Folds are kept per
project (`Folds`: project id → folded group ids; `setFolded`, `isFolded`) as one machine-local app
state key, `board.needs-you.folds` (`FOLDS_KEY`, `parseFolds` drops anything that is not a known
group), read and followed through the other frames by `useAppState` (`src/core/app-state.ts`,
`useNeedsYouFolds`). A project's folds are one set: its panel inside the project and its section
at Workspace — All projects, or the project opened — fold together, and they survive a restart
([[settings-and-state]] "Machine-local state"). The groups render once the folds are read.

## At Workspace

`NeedsYouWorkspace`, three levels (`Level`):

- **The list** — where it opens. **All projects** first, with the total, then every project with
  something waiting, in sidebar order with its group; each row carries its counts in the chooser's
  words ("1 in review · 1 signal needs you · 2 new signals", `needsYouParts`; [[backlog-location]] "At Workspace: the project chooser").
  Projects with nothing waiting or without a backlog are left out (`waitingProjects`); with nothing
  anywhere the panel says "Nothing needs you" and shows no row.
- **A project** — a click on its row: that project's groups, as the panel shows them inside the
  project. A project that empties while open says "Nothing needs you".
- **All projects** — every project's groups as one list, one section per project in list order.

An opened level starts with a **back row** naming it (the project, or "All projects"); it stays in
view while the level scrolls, and a click returns to the list, with the keyboard on the row that was
open. Every level is live like the panel inside a project. A ticket opened from here opens in its
project, so Pomade switches to that project and the panel becomes that project's.

The opened level is not stored: the panel is on the list each time Pomade comes to Workspace, and it
falls back to the list when the opened project leaves the workspace (`shownLevel`).
