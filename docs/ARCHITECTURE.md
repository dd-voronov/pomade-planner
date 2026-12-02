---
doc: docs/ARCHITECTURE.md
audience: engineers, product
holds: the map of the two apps — what they are, their shape, the stack and the repo layout, how one codebase builds both, what is the apps' and what is the platform's, the data model, and the map of the module docs and the user guide
kind: reference
---

# pomade-planner — Architecture

The `pomade-planner` repository builds two Pomade apps, for personal planning and for project
backlogs: **Planner** (app `pomade-planner`) — to-dos, recurring tasks, daily notes, notes and
thoughts — and **Board** (app `pomade-board`) — a kanban view over each project's frontmatter
backlog, in three areas: Signals · Problems · Solutions. Each is installed, opened and removed on
its own and works without the other.

This doc is the cross-cutting overview: the shape of the two apps and what lives where. Each feature
area's design and implementation is in [modules](modules/index.md) (`docs/modules/`); the user's view is the [user
guide](user-guide/index.md). The platform frame is in `../Pomade/docs/PLATFORM.md`.

## Shape

| | Planner | Board |
|---|---|---|
| **App id, name** | `pomade-planner`, "Planner" | `pomade-board`, "Board" |
| **UI** | a web app (iframe on `pomade-app://pomade-planner/`): the Planner panel, the Planner tab, the quick-add form | a web app (iframe on `pomade-app://pomade-board/`): the Board tab, the "Needs you" panel |
| **Strip icon** | **Planner** — fills the side panel with the Planner (an add in the overlay brings the panel forward on the new item); badge = overdue + due today (red when anything is overdue). Its panel starts hidden at Pomade's launch (`startOnLaunch`, the app's launch panel) — the one frame that sets the badge, posts the morning summary and makes the day's daily note ([[attention]], [[daily-notes]]) | **Board** — fills the side panel with "Needs you" ([[needs-you]]); the panel's **Open Board in tab** opens or focuses the active project's Board tab |
| **New-tab menu** (the default view, route `""`) | the Planner tab | the Board tab |
| **Shortcut** | ⌘⇧A, quick add ([[quick-add]]) | none |
| **Backend** | none | none |
| **Commands** | `pomade-planner today` ([[today-command]]) | none |
| **Capabilities** | `project.read`, `project.write` (each project's scope folder, [[projects]]), `files.read`, `files.write`, `tabs.open` | the same; `project.write` for its per-project settings |
| **Events** ([[host-api-usage]]) | subscribes to Pomade ready and the project events, and to its own `item.added`; publishes `item.added` (after an add in the overlay) | subscribes to the project events |
| **Data** ([[settings-and-state]]) | `Apps/pomade-planner/`, the tasks folder | `Apps/pomade-board/`, each project's backlog folder |

## Stack

TypeScript strict and React on `pomade-kit`'s SDK (`github:dd-voronov/pomade-kit`, the tag pinned in
`package.json`), built by Vite; vitest; Playwright.

## Repo layout

- `apps/<app>/` — each app's page, entry and manifest.
- `src/planner/`, `src/board/`, `src/core/` (in both builds).
- `cli/` — the `today` command.
- `fake-host/` — the test harness.
- `docs/modules/index.md` maps each module to its code.

## One codebase, two builds

Each app is a folder under `apps/` — its page, its entry and its manifest with its icon — over the
code in `src/`: `src/planner/` goes into the Planner, `src/board/` into the Board, and `src/core/`
(the shell, the Host API helpers, the base styles) into both. `npm run build` makes two
self-contained app folders, `dist/planner/` and `dist/board/`, each installable as it is. A frame
renders only its own app's views. Neither app calls the other, reads the other's settings or state,
or needs it installed ([[app-shell-and-two-apps]]).

## Platform and apps

**On the platform only.** Each app uses only the Host API (`pomade-kit` SDK, pinned at v0.22.0) and
`pomade-kit`'s pure logic, and each manifest asks for the capabilities and events its own code uses, no more
([[host-api-usage]]). Both wear Pomade's theme and draw every colour from its tokens ([[theme]]).

**Placement.** Two apps (`../Pomade/docs/PLATFORM.md` rule 1), web UIs only: no backend; one
command, `pomade-planner today`. What is each app's, and what is the platform's or the kit's:

| Capability | Where |
|---|---|
| Planner views, its file model, quick-add form, settings, `today` command | the Planner app (`pomade-planner`), this repo |
| Board and "Needs you" views, the backlog's file model, its settings | the Board app (`pomade-board`), this repo |
| Editing an item | Pomade's editor |
| Strip, panels, tabs, overlay, notifications, watcher, events | the platform (Host API) |
| Frontmatter write, schedules, date phrases | `pomade-kit` |

## Data model

Both apps rest on one architecture: every item is one md file with frontmatter, the file on disk is
the truth, the app writes single frontmatter fields and leaves every other byte alone, and an item's
full detail opens in Pomade's own editor ([[file-model]]).

**App data:** the user-chosen tasks folder (asked on first run); each app's settings in its own
folder, `<workspace>/Apps/pomade-planner/` and `<workspace>/Apps/pomade-board/`; machine-local state
in Pomade's user data (`app-state/<app id>/`) ([[settings-and-state]]).

## Item detail

A Planner item opens in place in the Planner tab — a compact view of its fields and its text, with
**Open in tab** for the full editor ([[item-in-place]]); a Board ticket opens its md file in a
normal Pomade editor tab (frontmatter as editable properties, the body as description). An editor
tab the Planner opens is in the project the Planner is shown in; a Board ticket's is in its board's
project ([[host-api-usage]] "Editor tabs in their project").

## Where the detail lives

- **`docs/modules/`** ([index](modules/index.md)) — engineering and product docs per module:
  - `core/` — the shell and the two builds, the shared file model (live folders, field-only and
    conditional writes, unreadable items), settings and state, Host API usage, theme, tooltips and
    popovers, the test harness.
  - `planner/` — storage and item types, projects, days and Today, recurring, daily notes, views,
    trimming, the item in place, quick add, attention, settings and onboarding, the `today` command.
  - `board/` — the backlog location and Workspace chooser, the convention with its areas and
    columns, editing (drag, popover, triage, create), "Needs you".
- **`docs/user-guide/`** ([index](user-guide/index.md)) — how to use both apps, from the user's
  side: getting started, the Planner, the Board, files and their format, settings, shortcuts,
  troubleshooting.
