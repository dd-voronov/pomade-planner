---
doc: docs/user-guide/index.md
audience: users
holds: the user guide's map — what Planner and Board are for and a summary of each guide page
kind: reference
---

# Planner and Board — user guide

Two Pomade apps, each installed and removed on its own; neither needs the other.

- **Planner** — to-dos, recurring tasks, daily notes, notes and thoughts. Every item is one Markdown
  file with frontmatter in a tasks folder you choose. It lives in Pomade's side panel (Planner icon)
  and in a full tab, with four views — Today, Project, Recurring, All — following the active Pomade
  project. ⌘⇧A adds an item from anywhere in Pomade. The Planner icon carries a badge of what is
  overdue or due today, a notification sums up the day at Pomade's start, and a daily note is made
  for each day Pomade runs. `pomade-planner today` prints Today in a terminal.
- **Board** — a kanban over a project's backlog folder (`private/roadmap/` by default, set on the
  Board's settings page for the workspace or per project): one ticket per
  Markdown file, in three areas — Signals, Problems, Solutions. Dragging a card changes its
  `status:`; **+** on a column (on Signals, **+ New signal**) creates a ticket with the next free
  ID; dropping a signal on Triaged opens the Triage dialog for its links; right-click sets priority
  and parent. The Board icon opens the side panel "Needs you": tickets in review, signals that need you and
  new signals; its **Open Board in tab** button opens the board.

Both apps treat the file on disk as the truth: edits made anywhere (Pomade's editor, Obsidian, git,
an agent) show within about a second, and the apps write only the frontmatter keys they change.

## Pages

- [Getting started](getting-started.md) — how the apps get into Pomade (bundled with a Pomade
  release, or `npm run install-app` for a dev build), removing them, and the first run: choosing the
  tasks folder and the backlog folder.
- [Planner](planner.md) — item types, the four views, panel vs tab, adding (quick add and in place),
  the item's compact view, recurring rules, daily notes and the template, pins, projects and
  mix-ins, select mode, the badge and morning summary, and the `pomade-planner today` command.
- [Board](board.md) — where the backlog is, areas and columns, dragging, the card popover, creating
  tickets and how IDs are picked, triaging signals in the Triage dialog, the "Needs you" panel and
  the Workspace project list.
- [Keyboard and mouse](shortcuts.md) — every shortcut and mouse modifier of both apps, grouped by
  where it works.
- [Settings and data](settings.md) — every setting of the Planner's and the Board's settings
  pages, where it is changed and stored, and where each app keeps its data and machine-local state.
- [Files and format](files-and-format.md) — what to write by hand: frontmatter per item type, the
  `repeat:` rule syntax, the `## Log`, ticket frontmatter; what the apps write and never touch; what
  happens when a file changed on disk.
- [Troubleshooting and limits](troubleshooting.md) — messages you may see, what they mean and what
  to do, and what the apps deliberately don't do.
