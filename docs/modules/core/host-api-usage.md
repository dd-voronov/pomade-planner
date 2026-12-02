---
doc: docs/modules/core/host-api-usage.md
audience: engineers, product
holds: which Pomade and `pomade-kit` features the apps need and how each is used: each manifest's capabilities and events, overlay, launch panel, `panel.show`, the Planner's own event, badge, notices, tabs, conditional writes, pickers, bulk delete, scope folders, project events; which project an editor tab opens in
kind: reference
---

# Host API and kit usage — what the apps take from Pomade and pomade-kit

**Module:** `core` · **UI:** — · **Code:** `src/core/host.ts`,
`src/core/views.ts`, the Host API calls across `src/planner/` and `src/board/` · **e2e:**
`pomade-smoke.spec.ts`, `pomade-two-apps.spec.ts`, `pomade-project-removed.spec.ts`,
`pomade-planner-show-added.spec.ts`, `pomade-planner-template.spec.ts`,
`planner-projects-fake.spec.ts` (scope folders) · **Unit:**
`test/manifest.test.ts` · **Contract:**
`../Pomade/docs/HOST-API.md` (protocol); usage reference: the `pomade-kit` README
(`../pomade-kit/README.md`)

## What it does

Each app uses only the Host API (`pomade-kit` SDK) and `pomade-kit`'s pure logic:
`frontmatter-write` (through the Host API), `schedule`, `dates` / `date-phrases`, `frontmatter`
reads, `tokens.css`, and `pomade-kit/node` for the command. Each of the two apps is an ordinary app
to Pomade — its own manifest, install, dev link, new-tab menu row and frames — and the needs below
are met per app.

## Needs and where they are met

| Need | Provided by |
|---|---|
| App tab, manifest, install, dev link, app shortcut | `pomade:E-027` |
| Strip icons, panel / tab / both actions, badge | `pomade:E-029` |
| Folder read + watch, frontmatter, field-only write, create/move/rename, open file in a tab, active project, groups → projects, stable project ids, per-project settings | `pomade:E-030` |
| `project renamed`, `active project changed`, `Pomade ready` events | `pomade:E-031` |
| `project removed` event | `pomade:T-247` |
| A project's tasks folder in its scope (`project.addScopeFolder` and its siblings) | `pomade:E-047` |
| Notice with click action, icon badge | `pomade:E-032` |
| An app brings its own side panel forward (`panel.show`); `overlay.open` `anchor: "panel"` every time | `pomade:T-325` (Pomade `main`; `pomade-kit` v0.19.0) |
| `pomade-planner today` on `PATH` | `pomade:E-028` |
| Rule-8 banner when the app writes an open dirty file | `pomade:E-035` |
| File picker for the daily-note template (`files.pickFile`) | `pomade:T-245` |
| SDK, fake host | `pomade-kit:E-001` |
| Field-only frontmatter write | `pomade-kit:E-002` |
| Recurrence engine | `pomade-kit:E-003` |
| Date phrases | `pomade-kit:E-004` |

The apps require Pomade 0.3.3 or later and are built on `pomade-kit` v0.22.0; the platform with
`pomade:T-237`–`T-248` and `pomade:E-047`. `panel.show` and the beside-the-panel overlay every time
need the Pomade after 0.3.3: on 0.3.3 the panel is not brought forward and the call's refusal is
logged, the add itself unaffected. A manifest naming `project.removed` does not install on a
Pomade without it.

## Capabilities and events per app

Each manifest asks for exactly what its app's source uses (`test/manifest.test.ts`).

| | Planner | Board |
|---|---|---|
| Capabilities | `project.read`, `project.write`, `files.read`, `files.write`, `tabs.open` | the same five |
| What `project.write` is for | `project.addScopeFolder` / `removeScopeFolder` only | `project.setSettings` (the per-project backlog settings — of the active project from its board, of any project from the settings page) |
| Events subscribed | `pomade.ready`, `project.created`, `project.renamed`, `project.removed`, `project.updated`, `pomade-planner:item.added` | `project.created`, `project.renamed`, `project.removed`, `project.updated` |
| Events published | `item.added` | none |

Calls that need no capability: `state.*`, `tabs.openApp`, `overlay.open` / `resize` / `close`,
`panel.show`, `strip.setBadge`, `notices.post`, `events.subscribe` / `publish`. `tabs.open` is for
`tabs.openFile`; `files.pickFolder` and `files.pickFile` ask `files.read`;
`project.getScopeFolders` asks `project.read`.

## How each need is used

- **Quick add** is the Host API's overlay surface: a shortcut with action `overlay`, and
  `overlay.open` (`anchor: "panel"`) from the Planner panel; the form sizes its frame with
  `overlay.resize` ([[quick-add]] "The overlay").
- **After an overlay add** (every type but **Daily**) the overlay publishes the Planner's own event `item.added` with
  `{ path, contextId }` — the manifest's `events.publish`, heard by its tabs through
  `pomade-planner:item.added` in `events.subscribe` — and calls `panel.show({ route: addedRoute(path) })` (no capability) to bring
  the Planner panel forward on the item; the panel leaves that route with `panel.show({ route:
  "planner" })` ([[quick-add]] "After an add").
- **Badge, morning summary, the daily note before the Planner is first opened** come from
  `startOnLaunch` (the Planner panel is the launch panel), `strip.setBadge`, `notices.post` and the
  `pomade.ready` event ([[attention]], [[daily-notes]]). The summary's click is a notice action
  `openApp` at route `today` in the Workspace.
- **View state** lives in the Host API's `state` store ([[settings-and-state]]); a frame follows
  another frame's change through `state.onChange`.
- **Tabs.** An app opens its own tab at a route with `tabs.openApp`, never the other app's — the
  Planner panel's rows at an item's route, which an open tab receives as `route.changed`
  ([[item-in-place]] "From the panel"); the Board's Workspace chooser at `board` in a project; both side panels' **Open <App> in tab** (`OpenAppInTabButton`, `src/core/OpenInTab.tsx`) at the app's tab route (`planner`, `board`).
- **Edits.** The compact view's edits are `files.setField` / `removeField` / `setBody`; a recurring
  item's rule — a mapping, which `files.setField` does not take — is `files.setKeyLines` with the
  `repeat:` key's own lines (`formatSchedule`). An action's first write to an item or a ticket is
  conditional on the mtime read (`ifMtime`, refused as `changed-on-disk`) ([[file-model]] "Never
  over a newer file").
- **Pickers.** `files.pickFolder`: the Planner's tasks root (the dialog starts at the folder
  set), the Board's backlog folder (bounded by the project, starting at its root — for the active
  project from its board, for any project from the settings page, [[backlog-location]]). `files.pickFile`
  with `extensions: ["md"]` and no `under`: the daily-note template, chosen from the whole
  workspace ([[settings-and-onboarding]]).
- **Bulk delete.** `files.delete`, at most `FILES_DELETE_MAX_PATHS` (1000) paths a call
  ([[trimming]]).
- **Scope folders.** The Planner keeps each project's folder in the tasks root in that project's
  scope (`project.getScopeFolders` / `addScopeFolder` / `removeScopeFolder`, the Planner's only
  `project.write` calls) ([[projects]] "Scope folders").
- **Projects.** `project.list`, `project.getActive` / `onChange` (`useActiveProject`: followed
  through every `project.changed`, since a tab Pomade restores at launch receives the project active
  at launch in its `welcome`), and the `project.created` / `renamed` / `updated` / `removed`
  events ([[projects]], [[backlog-location]]).
- **The command** finds the workspace with `pomade-kit/node`'s `resolveWorkspace()`
  ([[today-command]]).

## Editor tabs in their project

- Planner: an editor tab opens in the project the Planner is shown in — the active project, the
  Workspace at Workspace — and Pomade stays there. Every way in calls `tabs.openFile({ path })`
  with no `projectId`, which Pomade reads as the active project: ⌘-click, **Open in tab**, ⇧⌘↵ in
  quick add, the **Daily** type, an unreadable file's row. A task of another project shown here
  opens here too. Each project's folder in the tasks folder is in that project's scope
  ([[projects]] "Scope folders"), so the project's own task opens with no mark; a no-project item,
  and another project's task opened inside a project, carry Pomade's orange "Outside this project"
  mark, and at Workspace nothing is outside.
- Board: a ticket opens in its board's project (`tabs.openFile` with that `projectId`), from the
  board and from "Needs you".

## Host errors

`src/core/host.ts`: `isNotFound`, `errorText`, and `diskReason` — a host disk error in a few words
(`EACCES` → "permission denied", `ENOSPC` → "the disk is full", else the message's first clause).
