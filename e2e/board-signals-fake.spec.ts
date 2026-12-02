// T-025 on pomade-kit's fake host (fixture test/fixtures/workspace.ts): the Signals area's six statuses
// — New · Delegated · Needs you · Triaged, On hold and Dismissed at the side —, the refused drop on
// Needs you, "+ New signal" in the board's header in place of the columns' +, and the "Needs you"
// panel's three groups, each folding per project and kept across a restart; the counts that name
// the signals that need you.

import { expect, test, type FrameLocator, type Locator, type Page } from "@playwright/test";
import type { JsonValue } from "pomade-kit/protocol";

import { BOARD_URL, HARNESS_PORT } from "../playwright.config";
import { ticketFile } from "../test/fixtures/backlog";
import { card, column, createdTicket, drag, withStatus } from "./fixtures/board";
import { shot } from "./fixtures/screens";

const ALPHA = "Projects/alpha/private/roadmap";
const DELTA = "Projects/delta/private/roadmap";

interface Open {
  project: string;
  surface?: "tab" | "panel";
  state?: Record<string, JsonValue>;
}

function harness({ project, surface = "tab", state }: Open): string {
  const params = new URLSearchParams({ app: BOARD_URL, surface, project });
  // The Board icon opens the panel; the Board tab is the app's tab at its route.
  if (surface === "panel") params.set("icon", "board");
  else params.set("route", "board");
  if (state) params.set("state", JSON.stringify(state));
  return `http://localhost:${HARNESS_PORT}/index.html?${params.toString()}`;
}

const frame = (page: Page): FrameLocator => page.frameLocator("#stage iframe >> nth=0");
const readFile = (page: Page, path: string) => page.evaluate((p) => window.fakeHost.readFile(p), path);
const readOrNull = (page: Page, path: string) =>
  page.evaluate((p) => {
    try {
      return window.fakeHost.readFile(p);
    } catch {
      return null;
    }
  }, path);
const writeFile = (page: Page, path: string, content: string) => page.evaluate(([p, c]) => window.fakeHost.writeFile(p, c), [path, content] as const);
const allState = (page: Page) => page.evaluate(() => ({ ...window.fakeHost.state }));

/** One signal of each new status in Alpha, beside the sample's S-001 (new). */
const SIGNALS = [
  { id: "S-002", title: "Reminder fired twice after wake", status: "needs-owner", priority: "P1" },
  { id: "S-003", title: "Daily note template ignores the folder", status: "delegated", priority: "P2" },
  { id: "S-004", title: "Waiting on the next Pomade release", status: "on-hold", priority: "P2" },
  { id: "S-005", title: "Board scroll jumps after a drop", status: "new", priority: "P2" },
] as const;
const signalPath = (id: string) => `${ALPHA}/${id}-signal.md`;

async function seedSignals(page: Page): Promise<void> {
  for (const s of SIGNALS) await writeFile(page, signalPath(s.id), ticketFile({ ...s, kind: "signal" }));
}

async function openSignals(page: Page, open: Omit<Open, "project"> = {}): Promise<FrameLocator> {
  await page.goto(harness({ project: "alpha", ...open }));
  const app = frame(page);
  await expect(app.getByTestId("board")).toBeVisible();
  await seedSignals(page);
  await app.getByTestId("area-signals").click();
  await expect(app.getByTestId("board")).toHaveAttribute("data-area", "signals");
  await expect(card(app, "S-005")).toBeVisible();
  return app;
}

async function openPanel(page: Page, project: string, state?: Record<string, JsonValue>): Promise<FrameLocator> {
  await page.goto(harness({ project, surface: "panel", ...(state ? { state } : {}) }));
  const app = frame(page);
  await expect(app.getByTestId("view-needs-you-panel")).toHaveAttribute("aria-busy", "false");
  return app;
}

/** The fold glyph's turn has ended: a screenshot shows it at rest. */
const settle = (page: Page) => page.evaluate(() => new Promise((done) => setTimeout(done, 200)));

const rowIds = (app: FrameLocator, group: string) => app.getByTestId(`needs-you-${group}`).getByTestId("needs-you-row").evaluateAll((els) => els.map((e) => e.getAttribute("data-id")));

test.use({ viewport: { width: 1440, height: 760 } });

let pageErrors: Error[] = [];

test.beforeEach(({ page }) => {
  pageErrors = [];
  page.on("pageerror", (e) => pageErrors.push(e));
});

test.afterEach(() => {
  expect(pageErrors).toEqual([]);
});

test.describe("Signals area", () => {
  test("a signal of each of the six statuses sits in its column, none in the Unreadable strip", async ({ page }) => {
    const app = await openSignals(page);
    await writeFile(page, signalPath("S-006"), ticketFile({ id: "S-006", kind: "signal", title: "Already fixed", status: "dismissed" }));
    await writeFile(page, signalPath("S-007"), ticketFile({ id: "S-007", kind: "signal", title: "Linked", status: "triaged", parent: "P-002" }));
    await expect(card(app, "S-007")).toBeVisible();
    expect(await app.getByTestId("column").evaluateAll((els) => els.map((e) => [e.getAttribute("data-status"), e.getAttribute("data-collapsed")]))).toEqual([
      ["new", "false"],
      ["delegated", "false"],
      ["needs-owner", "false"],
      ["triaged", "false"],
      ["on-hold", "true"],
      ["dismissed", "true"],
    ]);
    await expect(column(app, "needs-owner").getByTestId("column-label")).toHaveText("Needs you");
    await expect(column(app, "on-hold").getByTestId("column-label")).toHaveText("On hold");
    await expect(column(app, "needs-owner").locator('[data-id="S-002"]')).toBeVisible();
    await expect(column(app, "delegated").locator('[data-id="S-003"]')).toBeVisible();
    await expect(column(app, "on-hold").getByTestId("column-count")).toHaveText("1");
    await expect(column(app, "dismissed").getByTestId("column-count")).toHaveText("1");
    for (const id of ["S-002", "S-003", "S-004", "S-006", "S-007"]) {
      await expect(app.locator(`[data-testid="unreadable-card"][data-path="${signalPath(id)}"]`)).toHaveCount(0);
    }
    // No + on any Signals column; "+ New signal" sits in the header.
    await expect(app.getByTestId("column-add")).toHaveCount(0);
    await expect(app.getByTestId("board-create")).toHaveText("+ New signal");
    await shot(page, "t025-fake-signals-board");
  });

  test("dragging a signal from New to Delegated writes status: delegated", async ({ page }) => {
    const app = await openSignals(page);
    const path = signalPath("S-005");
    const before = await readFile(page, path);
    await drag(page, card(app, "S-005"), column(app, "delegated"));
    await expect(column(app, "delegated").locator('[data-id="S-005"]')).toBeVisible();
    await expect.poll(() => readFile(page, path)).toBe(withStatus(before, "delegated"));
  });

  test("a drag onto Needs you is refused on the overlay and writes nothing", async ({ page }) => {
    const app = await openSignals(page);
    const path = signalPath("S-005");
    const before = await readFile(page, path);
    await drag(page, card(app, "S-005"), column(app, "needs-owner"), async () => {
      await expect(app.getByTestId("drop-refusal")).toHaveText(/Only the session moves a signal to Needs you/);
      await expect(column(app, "needs-owner")).toHaveAttribute("data-refused", "true");
      // The column the card comes from never refuses it.
      await expect(column(app, "new")).toHaveAttribute("data-refused", "false");
      await shot(page, "t025-fake-needs-you-refused");
    });
    await expect(column(app, "new").locator('[data-id="S-005"]')).toBeVisible();
    await expect(column(app, "needs-owner").locator('[data-id="S-005"]')).toHaveCount(0);
    await page.evaluate(() => new Promise((done) => setTimeout(done, 300)));
    expect(await readFile(page, path)).toBe(before);
  });

  test("a signal in Needs you is dragged on to Delegated: the Owner sends it back", async ({ page }) => {
    const app = await openSignals(page);
    const path = signalPath("S-002");
    const before = await readFile(page, path);
    await drag(page, card(app, "S-002"), column(app, "delegated"));
    await expect.poll(() => readFile(page, path)).toBe(withStatus(before, "delegated"));
  });

  test("“+ New signal” in the header creates S-NNN with status: new in New; Problems keeps its columns' +", async ({ page }) => {
    const app = await openSignals(page);
    await app.getByTestId("board-create").click();
    const form = app.getByTestId("create-form");
    await expect(form).toBeVisible();
    await expect(app.getByTestId("create-preview")).toHaveText("S-006 · New");
    // Problem and Solution are optional: "No problem" and "No solution" are picked at first.
    await expect(form.locator('[data-testid="parent-option"][aria-selected="true"]')).toHaveText("No problem");
    await expect(form.locator('[data-testid="solution-option"][aria-selected="true"]')).toHaveText("No solution");
    await app.getByTestId("create-title").fill("Tab strip flickers on resize");
    await app.getByTestId("create-source").fill("use");
    await shot(page, "t025-fake-create-signal");
    await app.getByTestId("create-submit").click();
    const path = `${ALPHA}/S-006-tab-strip-flickers-on-resize.md`;
    await expect.poll(() => readOrNull(page, path)).toBe(createdTicket({ id: "S-006", kind: "signal", title: "Tab strip flickers on resize", status: "new", source: "use" }));
    await expect(column(app, "new").locator('[data-id="S-006"]')).toBeVisible();

    await app.getByTestId("area-problems").click();
    await expect(app.getByTestId("board-create")).toHaveCount(0);
    await expect(column(app, "backlog").getByTestId("column-add")).toBeVisible();
  });
});

test.describe("New signal's links", () => {
  test("Problem lists problems and Solution epics and tasks, open ones first; the picks are written as problem: and solution: and show as the card's chips", async ({ page }) => {
    const app = await openSignals(page);
    await app.getByTestId("board-create").click();
    const form = app.getByTestId("create-form");
    const ids = (options: Locator) => options.evaluateAll((els) => els.map((e) => e.getAttribute("data-id") ?? ""));
    const problems = form.getByTestId("parent-option");
    await expect(problems.first()).toHaveText("No problem");
    expect((await ids(problems)).slice(1).every((id) => id.startsWith("P-"))).toBe(true);
    await expect(problems.nth(1)).not.toHaveClass(/pick-option--closed/);
    await expect(problems.last()).toHaveClass(/pick-option--closed/);
    const solutions = form.getByTestId("solution-option");
    await expect(solutions.first()).toHaveText("No solution");
    expect((await ids(solutions)).slice(1).every((id) => /^[ET]-/.test(id))).toBe(true);
    await expect(solutions.nth(1)).not.toHaveClass(/pick-option--closed/);
    await expect(solutions.last()).toHaveClass(/pick-option--closed/);

    await app.getByTestId("create-title").fill("Sync drops a conflict");
    await form.getByTestId("parent-filter").fill("flaky");
    await expect(form.locator('[data-testid="parent-option"][aria-selected="true"]')).toHaveAttribute("data-id", "P-002");
    await form.getByTestId("solution-filter").fill("conflict resolution");
    await expect(form.locator('[data-testid="solution-option"][aria-selected="true"]')).toHaveAttribute("data-id", "T-004");
    await shot(page, "t025b-fake-create-signal-links");
    await app.getByTestId("create-submit").click();

    const path = `${ALPHA}/S-006-sync-drops-a-conflict.md`;
    await expect.poll(() => readOrNull(page, path)).toBe(createdTicket({ id: "S-006", kind: "signal", title: "Sync drops a conflict", status: "new", parent: "P-002", solution: "T-004" }));
    await expect(column(app, "new").locator('[data-id="S-006"]').getByTestId("card-link")).toHaveText(["P-002", "T-004"]);
  });
});

test.describe("Needs you", () => {
  test("three groups in order — In review, Signals need you, New signals —; on-hold and delegated stay out", async ({ page }) => {
    await page.goto(harness({ project: "alpha", surface: "panel" }));
    await seedSignals(page);
    const app = frame(page);
    await expect.poll(() => rowIds(app, "signals")).toEqual(["S-005", "S-001"]);
    expect(await app.locator(".ny-group").evaluateAll((els) => els.map((e) => e.getAttribute("data-testid")))).toEqual(["needs-you-review", "needs-you-needsOwner", "needs-you-signals"]);
    await expect(app.getByTestId("needs-you-needsOwner").getByRole("heading")).toHaveText("Signals need you 1");
    expect(await rowIds(app, "needsOwner")).toEqual(["S-002"]);
    await expect(app.locator('[data-testid="needs-you-row"][data-id="S-003"], [data-testid="needs-you-row"][data-id="S-004"]')).toHaveCount(0);
    await shot(page, "t025-fake-panel-groups");
  });

  test("folding New signals in one project hides its rows and keeps its count; another project stays unfolded; the fold survives a restart", async ({ page }) => {
    const app = await openPanel(page, "alpha");
    await writeFile(page, `${DELTA}/S-001-delta-signal.md`, ticketFile({ id: "S-001", kind: "signal", title: "Delta signal", status: "new" }));
    const signals = app.getByTestId("needs-you-signals");
    const toggle = signals.getByTestId("needs-you-group-toggle");
    await expect(toggle).toHaveAttribute("aria-expanded", "true");
    await toggle.click();
    await expect(signals).toHaveAttribute("data-folded", "true");
    await expect(toggle).toHaveAttribute("aria-expanded", "false");
    await expect(signals.getByTestId("needs-you-row")).toHaveCount(0);
    await expect(signals.getByTestId("needs-you-group-count")).toHaveText("1");
    // The other groups keep their rows.
    expect(await rowIds(app, "review")).toEqual(["E-017", "P-005"]);
    await settle(page);
    await shot(page, "t025-fake-panel-folded");

    await page.evaluate(() => window.fakeHost.setActiveProject("delta"));
    await expect(app.getByTestId("view-needs-you-panel")).toHaveAttribute("data-project", "delta");
    await expect(app.getByTestId("needs-you-signals")).toHaveAttribute("data-folded", "false");
    expect(await rowIds(app, "signals")).toEqual(["S-001"]);

    // A restart: a new frame on the state the app left.
    const state = await allState(page);
    const again = await openPanel(page, "alpha", state);
    await expect(again.getByTestId("needs-you-signals")).toHaveAttribute("data-folded", "true");
    await expect(again.getByTestId("needs-you-signals").getByTestId("needs-you-row")).toHaveCount(0);
    await expect(again.getByTestId("needs-you-signals").getByTestId("needs-you-group-count")).toHaveText("1");
    await again.getByTestId("needs-you-signals").getByTestId("needs-you-group-toggle").click();
    expect(await rowIds(again, "signals")).toEqual(["S-001"]);
  });

  test("at Workspace each project's section folds on its own, and shares the project's fold", async ({ page }) => {
    const app = await openPanel(page, "workspace", { "board.needs-you.folds": { alpha: ["review"] } });
    await app.getByTestId("needs-you-all").click();
    const alpha = app.locator('[data-testid="needs-you-project"][data-project="alpha"]');
    const delta = app.locator('[data-testid="needs-you-project"][data-project="delta"]');
    await expect(alpha.getByTestId("needs-you-review")).toHaveAttribute("data-folded", "true");
    await expect(delta.getByTestId("needs-you-review")).toHaveAttribute("data-folded", "false");
    await delta.getByTestId("needs-you-review").getByTestId("needs-you-group-toggle").click();
    await expect(delta.getByTestId("needs-you-review").getByTestId("needs-you-row")).toHaveCount(0);
    await expect(alpha.getByTestId("needs-you-review")).toHaveAttribute("data-folded", "true");
    await expect.poll(() => page.evaluate(() => window.fakeHost.state["board.needs-you.folds"])).toEqual({ alpha: ["review"], delta: ["review"] });
    await settle(page);
    await shot(page, "t025-fake-panel-all-folded");
  });

  test("the counts name the signals that need you: Workspace list and the Board's project chooser", async ({ page }) => {
    await page.goto(harness({ project: "workspace", surface: "panel" }));
    await seedSignals(page);
    const app = frame(page);
    const alpha = app.locator('[data-testid="needs-you-list-project"][data-project="alpha"]');
    await expect(alpha.getByTestId("needs-you-list-count")).toHaveText(["2 in review", "1 signal needs you", "2 new signals"]);
    await shot(page, "t025-fake-panel-list");

    await page.goto(harness({ project: "workspace" }));
    await seedSignals(page);
    const chooser = frame(page).locator('[data-testid="chooser-project"][data-project="alpha"]');
    await expect(chooser.getByTestId("chooser-needs-you")).toHaveText("2 in review · 1 signal needs you · 2 new signals");
  });
});
