import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";

import { PickList } from "./PickList";
import { Popover } from "../core/Popover";
import { isOpen } from "./model/areas";
import { filterParents } from "./model/parents";
import { copyDuplicate, hasLinks, linkCandidates, NO_LINKS, TAB_KINDS, toggleId, type LinkTab } from "./model/signal-links";
import type { Rect } from "../core/place";
import type { Kind, SignalLinks, Ticket } from "./model/ticket";

interface TriageDialogProps {
  anchor: Rect;
  signal: Ticket;
  tickets: readonly Ticket[];
  /** Triage it with these links. */
  onTriage: (links: SignalLinks) => void;
  /** Cancel, Escape or a click outside: the drop is cancelled, nothing is written. */
  onCancel: () => void;
  restoreFocus: () => void;
}

const KIND_LETTER: Record<Kind, string> = { problem: "P", epic: "E", task: "T", signal: "S" };

const TABS: readonly { tab: LinkTab; label: string; search: string }[] = [
  { tab: "problems", label: "Problems", search: "Search problems by ID or title" },
  { tab: "solutions", label: "Epics & tasks", search: "Search epics and tasks by ID or title" },
];

const idOf = (ticket: Ticket): string => ticket.id;
const closedClass = (ticket: Ticket): string => (isOpen(ticket) ? "" : "pick-option--closed");

function LinkOption(ticket: Ticket, badge: boolean) {
  return (
    <>
      {badge ? <span className={`kind-badge kind-badge--${ticket.kind}`}>{KIND_LETTER[ticket.kind]}</span> : null}
      <span className="pick-option__id">{ticket.id}</span>
      <span className="pick-option__title">{ticket.title}</span>
      {!isOpen(ticket) && ticket.status !== null ? <span className="pick-option__meta">{ticket.status}</span> : null}
    </>
  );
}

const problemOption = (ticket: Ticket) => LinkOption(ticket, false);
const solutionOption = (ticket: Ticket) => LinkOption(ticket, true);

/**
 * Dropping a signal on Triaged opens this: its links — problems, epics and tasks, any number — in
 * one search list with two tabs, and an optional "Duplicate of" another signal, whose links are
 * copied in once when picked. Prefilled with the signal's links; the primary button triages it.
 */
export function TriageDialog({ anchor, signal, tickets, onTriage, onCancel, restoreFocus }: TriageDialogProps) {
  const [links, setLinks] = useState<SignalLinks>(() => {
    const now = signal.links ?? NO_LINKS;
    return { problems: [...now.problems], solutions: [...now.solutions], duplicateOf: now.duplicateOf };
  });
  const [tab, setTab] = useState<LinkTab>("problems");
  /** The "Duplicate of" list is open in place of the links. */
  const [picking, setPicking] = useState(false);
  /** The signal whose links were copied in by picking it here. */
  const [copiedFrom, setCopiedFrom] = useState<string | null>(null);
  const body = useRef<HTMLDivElement>(null);

  const candidates = useMemo(
    () => ({
      problems: linkCandidates(tickets, TAB_KINDS.problems),
      solutions: linkCandidates(tickets, TAB_KINDS.solutions),
      signals: linkCandidates(tickets, ["signal"], signal.id),
    }),
    [tickets, signal.id],
  );
  const titleOf = useMemo(() => new Map(tickets.map((t) => [t.id, t.title])), [tickets]);

  // The list in view takes the focus when the dialog switches between the links and the duplicate list.
  const switched = useRef(false);
  useEffect(() => {
    if (!switched.current) {
      switched.current = true;
      return;
    }
    body.current?.querySelector<HTMLElement>(".pick-list__filter")?.focus();
  }, [picking]);

  const focusFilter = () => requestAnimationFrame(() => body.current?.querySelector<HTMLElement>(".pick-list__filter")?.focus());

  const key = tab === "problems" ? "problems" : "solutions";
  const toggle = (id: string | null) => {
    if (id === null) return;
    setLinks((l) => ({ ...l, [key]: toggleId(l[key], id) }));
  };
  const remove = (role: LinkTab, id: string) => {
    setLinks((l) => ({ ...l, [role]: l[role].filter((x) => x !== id) }));
    focusFilter();
  };
  const pickDuplicate = (id: string | null) => {
    const duplicate = candidates.signals.find((t) => t.id === id);
    if (!duplicate) return;
    setLinks(copyDuplicate(duplicate));
    setCopiedFrom(duplicate.id);
    setPicking(false);
  };
  const removeDuplicate = () => {
    setLinks((l) => ({ ...l, duplicateOf: null }));
    setCopiedFrom(null);
    focusFilter();
  };

  // Escape in the duplicate list goes back to the links; elsewhere it cancels the drop (the popover's own Escape).
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "Escape" && picking) {
      e.preventDefault();
      setPicking(false);
    }
  };

  const linked = hasLinks(links);
  const chips = [...links.problems.map((id) => ({ id, role: "problems" as const })), ...links.solutions.map((id) => ({ id, role: "solutions" as const }))];
  const current = TABS.find((t) => t.tab === tab) ?? TABS[0];
  return (
    <Popover anchor={anchor} label={`Triage ${signal.id}`} testId="triage-dialog" className="popover--form" onClose={onCancel} restoreFocus={restoreFocus}>
      <div ref={body} className="pop-form" onKeyDown={onKeyDown}>
        <header className="pop-form__head pop-form__head--stack">
          <span className="pop-form__title" data-testid="triage-title">
            Triage {signal.id}
          </span>
          <span className="pop-form__meta">
            <span className="pop-form__id">{signal.id}</span> {signal.title}
          </span>
        </header>

        {picking ? (
          <div className="pop-field">
            <span className="pop-field__label">Duplicate of</span>
            <PickList
              items={candidates.signals}
              filter={filterParents}
              idOf={idOf}
              value={links.duplicateOf}
              mode="pick"
              onChange={pickDuplicate}
              label="Duplicate of"
              placeholder="Search signals by ID or title"
              emptyText={(query) => `No signal matches “${query}”`}
              renderOption={problemOption}
              optionClass={closedClass}
              testId="duplicate"
              autoFocus
            />
          </div>
        ) : (
          <>
            {links.duplicateOf !== null ? (
              <div className="pop-field">
                <span className="pop-field__label">Duplicate of</span>
                <div className="pop-chips">
                  <span className="link-chip link-chip--wide" data-testid="triage-duplicate" data-id={links.duplicateOf}>
                    <b>{links.duplicateOf}</b>
                    <span className="link-chip__title">{titleOf.get(links.duplicateOf) ?? ""}</span>
                    <button type="button" className="link-chip__remove" aria-label={`Not a duplicate of ${links.duplicateOf}`} data-tip="Not a duplicate — the links stay" data-testid="triage-duplicate-remove" onClick={removeDuplicate}>
                      ×
                    </button>
                  </span>
                </div>
              </div>
            ) : (
              <button type="button" className="pop-link" data-testid="triage-duplicate-open" onClick={() => setPicking(true)}>
                Duplicate of a signal…
              </button>
            )}
            <div className="pop-field">
              <span className="pop-field__label">
                Links {linked ? null : <span className="pop-field__hint">none yet — optional</span>}
              </span>
              {chips.length > 0 ? (
                <div className="pop-chips" data-testid="triage-links">
                  {chips.map(({ id, role }) => (
                    <span key={`${role}:${id}`} className={`link-chip${role === "problems" ? " link-chip--problem" : ""}`} data-testid="triage-link" data-id={id} title={titleOf.get(id)}>
                      <b>{id}</b>
                      <button type="button" className="link-chip__remove" aria-label={`Remove ${id}`} data-testid="triage-link-remove" onClick={() => remove(role, id)}>
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              ) : null}
              {copiedFrom !== null && links.duplicateOf === copiedFrom ? (
                <p className="pop-form__note" data-testid="triage-copied">
                  Copied from {copiedFrom} once. Edit freely — {copiedFrom} stays as it is.
                </p>
              ) : null}
              <div className="segmented" role="radiogroup" aria-label="Link to" data-testid="triage-tabs">
                {TABS.map((t) => (
                  <label key={t.tab} className="segmented__option">
                    <input type="radio" name={`triage-tab-${signal.id}`} value={t.tab} checked={tab === t.tab} data-testid={`triage-tab-${t.tab}`} onChange={() => setTab(t.tab)} />
                    <span>{t.label}</span>
                  </label>
                ))}
              </div>
              <PickList
                key={tab}
                items={candidates[tab]}
                filter={filterParents}
                idOf={idOf}
                value={null}
                isChosen={(id) => links[key].includes(id)}
                mode="pick"
                onChange={toggle}
                label={current?.label ?? "Links"}
                placeholder={current?.search ?? ""}
                emptyText={(query) => `Nothing matches “${query}”`}
                renderOption={tab === "problems" ? problemOption : solutionOption}
                optionClass={closedClass}
                testId="link"
                autoFocus
              />
            </div>
          </>
        )}

        <footer className="pop-form__actions">
          <button type="button" className="btn btn--ghost" data-testid="triage-cancel" onClick={onCancel}>
            Cancel
          </button>
          <button type="button" className="btn btn--primary" data-testid="triage-submit" onClick={() => onTriage(links)}>
            {linked ? "Triage" : "Triage without links"}
          </button>
        </footer>
      </div>
    </Popover>
  );
}
