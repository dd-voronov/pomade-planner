import { cardLinks } from "./model/signal-links";
import type { SignalLinks, Ticket } from "./model/ticket";

interface LinkChipsProps {
  links: SignalLinks;
  /** The signal `duplicate_of:` names, when the backlog has it: its chip opens it. */
  duplicate: Ticket | null;
  /** Open the duplicated signal's file; absent: the chip is read-only. */
  onOpenDuplicate?: (signal: Ticket) => void;
  /** How many link chips show before "+N". */
  max?: number;
}

/**
 * A signal's links as chips: "= S-NNN" for the signal it duplicates, then its problems (violet) and
 * its epics and tasks (the solution chip), at most `max`, then "+N".
 */
export function LinkChips({ links, duplicate, onOpenDuplicate, max = Infinity }: LinkChipsProps) {
  const { shown, more } = cardLinks(links, max);
  const dup = links.duplicateOf;
  const open = duplicate !== null && onOpenDuplicate !== undefined ? onOpenDuplicate : null;
  return (
    <>
      {dup !== null ? (
        open !== null && duplicate !== null ? (
          <button
            type="button"
            className="dup-chip dup-chip--link"
            data-testid="card-duplicate"
            data-tip={`Duplicate of ${dup} — open it`}
            onPointerDown={(e) => e.stopPropagation()}
            onKeyDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation();
              open(duplicate);
            }}
          >
            = {dup}
          </button>
        ) : (
          <span className="dup-chip" data-testid="card-duplicate" title={duplicate === null ? `Duplicate of ${dup} — not in this backlog` : `Duplicate of ${dup}`}>
            = {dup}
          </span>
        )
      ) : null}
      {shown.map((link) => (
        <span
          key={`${link.role}:${link.id}`}
          className={`parent-chip parent-chip--${link.role}`}
          data-testid="card-link"
          data-id={link.id}
          title={`${link.role === "problem" ? "Problem" : "Solution"} ${link.id}`}
        >
          {link.id}
        </span>
      ))}
      {more > 0 ? (
        <span className="card__more" data-testid="card-links-more" title={`${more} more link${more === 1 ? "" : "s"}`}>
          +{more}
        </span>
      ) : null}
    </>
  );
}
