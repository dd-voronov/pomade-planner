import { useMemo } from "react";
import type { HostClient } from "pomade-kit/sdk";
import type { ProjectRef } from "pomade-kit/protocol";

import { EmptyState } from "../core/EmptyState";
import { useActiveProject } from "../core/host";
import { OpenAppInTabButton } from "../core/OpenInTab";
import { ROUTES } from "../core/views";
import { Groups, needsYouGlyph as glyph, nothingText, useNeedsYouFolds } from "./NeedsYouGroups";
import { NeedsYouWorkspace } from "./NeedsYouWorkspace";
import { needsYou, needsYouCount } from "./model/needs-you";
import { useBacklog, useProjectBoard } from "./useBoardData";

/** Inside a project: its review tickets, the signals that need you and the new signals. */
function ProjectNeedsYou({ host, project }: { host: HostClient; project: ProjectRef }) {
  const { state } = useProjectBoard(host, project);
  const [folds, setFolds] = useNeedsYouFolds(host);
  const { state: backlog } = useBacklog(host, state.status === "ready" ? state.location.path : null);
  const items = useMemo(() => (backlog.status === "ready" ? needsYou(backlog.backlog.tickets) : null), [backlog]);

  let body;
  if (state.status === "error" || backlog.status === "error") {
    body = (
      <EmptyState tag="div" testId="needs-you-error" glyph={glyph} title="Can't read the backlog">
        {state.status === "error" ? state.message : backlog.status === "error" ? backlog.message : null}
      </EmptyState>
    );
  } else if (backlog.status === "missing") {
    body = (
      <EmptyState tag="div" testId="needs-you-no-backlog" glyph={glyph} title="No backlog found">
        {project.name} has no backlog folder yet. Choose one on its Board.
      </EmptyState>
    );
  } else if (items && needsYouCount(items) === 0) {
    body = (
      <EmptyState tag="div" testId="needs-you-empty" glyph={glyph} title="Nothing needs you">
        {nothingText(project.name)}
      </EmptyState>
    );
  } else if (items && folds) {
    body = <Groups host={host} projectId={project.id} items={items} folds={folds} onFolds={setFolds} />;
  }
  return (
    <main className="needs-you" data-testid="view-needs-you-panel" data-project={project.id} aria-busy={body === undefined}>
      {body}
    </main>
  );
}

/**
 * The Board icon's side panel ([[needs-you]]): a header with "Open Board in tab" — the Planner
 * panel's button, in the same place — over what waits on you, for the active project or the
 * workspace's projects at Workspace.
 */
export function NeedsYouPanel({ host }: { host: HostClient }) {
  const project = useActiveProject(host);
  return (
    <div className="ny-panel">
      <header className="ny-header">
        <h1 className="ny-header__title">Needs you</h1>
        <OpenAppInTabButton host={host} app="Board" route={ROUTES.board} testId="board-open-tab" />
      </header>
      {project.kind === "workspace" ? <NeedsYouWorkspace host={host} /> : <ProjectNeedsYou key={project.id} host={host} project={project} />}
    </div>
  );
}
