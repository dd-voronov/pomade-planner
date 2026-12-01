import type { HostClient } from "pomade-kit/sdk";

import { useAppState } from "../core/app-state";
import { BoardGlyph } from "./BoardGlyph";
import { FOLDS_KEY, GROUPS, isFolded, parseFolds, serializeFolds, setFolded, type Folds, type NeedsYou } from "./model/needs-you";
import type { Kind, Ticket } from "./model/ticket";

const KIND_LETTER: Record<Kind, string> = { problem: "P", epic: "E", task: "T", signal: "S" };

interface RowsProps {
  host: HostClient;
  projectId: string;
  items: NeedsYou;
  folds: Folds;
  onFolds: (next: Folds) => void;
}

/** Which groups are folded, per project (`null` until read); the other frames follow a change. */
export function useNeedsYouFolds(host: HostClient): [Folds | null, (next: Folds) => void] {
  return useAppState(host, FOLDS_KEY, parseFolds, serializeFolds);
}

function FoldGlyph() {
  return (
    <svg className="ny-group__fold" width="10" height="10" viewBox="0 0 10 10" fill="none" aria-hidden="true">
      <path d="M2 3.5l3 3 3-3" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Row({ ticket, onOpen }: { ticket: Ticket; onOpen: () => void }) {
  const p = ticket.priority;
  return (
    <li>
      <button type="button" className="ny-row" data-testid="needs-you-row" data-id={ticket.id} data-path={ticket.path} onClick={onOpen} title={ticket.title}>
        <span className="ny-row__meta">
          <span className={`kind-badge kind-badge--${ticket.kind}`}>{KIND_LETTER[ticket.kind]}</span>
          <span className="ny-row__id">{ticket.id}</span>
          {p !== null ? <span className={`priority priority--${/^P[0-3]$/.test(p) ? p.toLowerCase() : "other"}`}>{p}</span> : null}
        </span>
        <span className="ny-row__title">{ticket.title}</span>
      </button>
    </li>
  );
}

/**
 * The groups of one backlog — in review, signals that need you, new signals — each only when it has
 * rows. A click on a group's title folds or unfolds its rows; a folded group keeps its count.
 */
export function Groups({ host, projectId, items, folds, onFolds }: RowsProps) {
  const openTicket = (path: string) => void host.tabs.openFile({ path, projectId }).catch(() => undefined);
  const groups = GROUPS.map((g) => ({ ...g, rows: items[g.id], folded: isFolded(folds, projectId, g.id) })).filter((g) => g.rows.length > 0);
  return (
    <>
      {groups.map((g) => (
        <section
          key={g.id}
          className={`ny-group${g.folded ? " ny-group--folded" : ""}`}
          data-testid={`needs-you-${g.id}`}
          data-folded={g.folded}
          aria-label={g.label}
        >
          <h3 className="ny-group__title">
            <button
              type="button"
              className="ny-group__toggle"
              data-testid="needs-you-group-toggle"
              aria-expanded={!g.folded}
              data-tip={g.folded ? `Show ${g.label.toLowerCase()}` : `Fold ${g.label.toLowerCase()}`}
              onClick={() => onFolds(setFolded(folds, projectId, g.id, !g.folded))}
            >
              <FoldGlyph />
              {g.label} <span className="ny-group__count" data-testid="needs-you-group-count">{g.rows.length}</span>
            </button>
          </h3>
          {g.folded ? null : (
            <ul className="ny-group__rows">
              {g.rows.map((t) => (
                <Row key={t.path} ticket={t} onOpen={() => openTicket(t.path)} />
              ))}
            </ul>
          )}
        </section>
      ))}
    </>
  );
}

/** The "Nothing needs you" state's text for a project, or "any project". */
export const nothingText = (where: string): string => `No tickets in review and no signals waiting for you in ${where}.`;

/** The glyph of the panel's empty states. */
export const needsYouGlyph = <BoardGlyph size={28} />;
