// "Open in tab": its glyph, and the side panel header's button that opens the app's own tab.

import type { HostClient } from "pomade-kit/sdk";

/** An arrow leaving a frame: open this in a tab. */
export function OpenInTabGlyph({ size = 16 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M6.5 3.5H4.3c-.7 0-1.3.6-1.3 1.3v6.9c0 .7.6 1.3 1.3 1.3h6.9c.7 0 1.3-.6 1.3-1.3V9.5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
      <path d="M9.5 2.8h3.7v3.7M13 3L7.8 8.2" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/**
 * A side panel's "Open <app> in tab" button: opens (or focuses) the app's tab at `route` in the
 * active project (`tabs.openApp`). Its tip and accessible name say which app opens, so it is never
 * mistaken for a row's "Open in tab", which opens an item.
 */
export function OpenAppInTabButton({ host, app, route, testId }: { host: HostClient; app: string; route: string; testId: string }) {
  const label = `Open ${app} in tab`;
  return (
    <button type="button" className="icon-btn" aria-label={label} data-tip={label} data-testid={testId} onClick={() => void host.tabs.openApp({ route }).catch(() => undefined)}>
      <OpenInTabGlyph />
    </button>
  );
}
