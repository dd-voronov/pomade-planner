// T-026 on pomade-kit's fake host: the Triage dialog a signal dropped on Triaged opens — links to
// problems, epics and tasks, and "Duplicate of" another signal — what it writes, and the link chips
// a signal card and its popover show. Delta's backlog (test/fixtures/backlog.ts) plus the signals and
// the task written below.

import { expect, test, type FrameLocator, type Page } from "@playwright/test";

import { BOARD_URL, HARNESS_PORT } from "../playwright.config";
import { card, column, drag, withStatus } from "./fixtures/board";
import { shot } from "./fixtures/screens";

const DELTA = "Projects/delta/private/roadmap";
const S013 = `${DELTA}/S-013-terminal-links-open-the-wrong-file.md`;
const S014 = `${DELTA}/S-014-cmd-click-opened-random-files.md`;
const S016 = `${DELTA}/S-016-board-scroll-jumps-after-a-drop.md`;
const S017 = `${DELTA}/S-017-filter-forgets-the-query.md`;

/** A signal file shaped like Pomade's own, its keys in the convention's order. */
function signalFile(id: string, title: string, status: string, extra: string[] = []): string {
  return ["---", `id: ${id}`, "kind: signal", `title: ${title}`, `status: ${status}`, "priority: P2", ...extra, "created: 2026-11-30", "updated: 2026-11-30", "reporter: nora", "source: use", "---", "", "What was seen, when and where.", ""].join("\n");
}

const FILES: Record<string, string> = {
  [`${DELTA}/T-031-board-keeps-its-scroll-after-a-drop.md`]: "---\nid: T-031\nkind: task\ntitle: Board keeps its scroll after a drop\nstatus: planned\nepic: E-017\n---\n",
  [S013]: signalFile("S-013", "Terminal links open the wrong file", "triaged", ["problem: [P-011, P-012, P-013]", "solution: [T-004, T-031]", "duplicate_of: S-014"]),
  [S014]: signalFile("S-014", "Cmd+click opened random files", "triaged", ["problem: P-013", "solution: [T-031, E-017]"]),
  [`${DELTA}/S-015-reminder-fired-twice.md`]: signalFile("S-015", "Reminder fired twice", "new"),
  [S016]: signalFile("S-016", "Board scroll jumps after a drop", "new"),
  [S017]: signalFile("S-017", "Filter forgets the query", "new", ["problem: P-011"]),
};

function harness(): string {
  const params = new URLSearchParams({ app: BOARD_URL, surface: "tab", route: "board", project: "delta" });
  return `http://localhost:${HARNESS_PORT}/index.html?${params.toString()}`;
}

const frame = (page: Page): FrameLocator => page.frameLocator("#stage iframe >> nth=0");
const readFile = (page: Page, path: string) => page.evaluate((p) => window.fakeHost.readFile(p), path);
const lastTab = (page: Page) => page.evaluate(() => window.fakeHost.openedTabs.at(-1));
const optionIds = (app: FrameLocator, testId: string) => app.getByTestId(testId).evaluateAll((els) => els.map((e) => e.getAttribute("data-id")));
const chipIds = (app: FrameLocator) => optionIds(app, "triage-link");

test.use({ viewport: { width: 1920, height: 900 } });

let pageErrors: Error[] = [];

test.beforeEach(({ page }) => {
  pageErrors = [];
  page.on("pageerror", (e) => pageErrors.push(e));
});

test.afterEach(() => {
  expect(pageErrors).toEqual([]);
});

/** Delta's Signals board with the files above. */
async function openSignals(page: Page): Promise<FrameLocator> {
  await page.goto(harness());
  const app = frame(page);
  await expect(app.getByTestId("board")).toBeVisible();
  await page.evaluate((files) => {
    for (const [path, content] of Object.entries(files)) window.fakeHost.writeFile(path, content);
  }, FILES);
  await app.getByTestId("area-signals").click();
  await expect(card(app, "S-016")).toBeVisible();
  return app;
}

/** Drag a signal onto Triaged; the dialog opens and nothing is written yet. */
async function dropOnTriaged(page: Page, app: FrameLocator, id: string, path: string): Promise<string> {
  const before = await readFile(page, path);
  await drag(page, card(app, id), column(app, "triaged"));
  await expect(app.getByTestId("triage-dialog")).toBeVisible();
  expect(await readFile(page, path)).toBe(before);
  return before;
}

test("dropping S-016 on Triaged opens the Triage dialog; P-012 and T-031 picked, Triage writes status, problem and solution", async ({ page }) => {
  const app = await openSignals(page);
  const before = await dropOnTriaged(page, app, "S-016", S016);
  const dialog = app.getByTestId("triage-dialog");
  await expect(dialog.getByTestId("triage-title")).toHaveText("Triage S-016");
  await expect(dialog).toContainText("Board scroll jumps after a drop");
  await expect(app.getByTestId("triage-submit")).toHaveText("Triage without links");
  await expect(app.getByTestId("link-filter")).toBeFocused();
  expect(await optionIds(app, "link-option")).toEqual(["P-013", "P-012", "P-011"]);
  await shot(page, "t026-fake-triage-empty");

  // Type to filter, Enter toggles the ✓.
  await page.keyboard.type("slow");
  expect(await optionIds(app, "link-option")).toEqual(["P-012"]);
  await page.keyboard.press("Enter");
  await expect(app.locator('[data-testid="link-option"][data-id="P-012"]')).toHaveAttribute("data-chosen", "true");
  expect(await chipIds(app)).toEqual(["P-012"]);
  await expect(app.getByTestId("triage-submit")).toHaveText("Triage");

  // Epics & tasks: open first, closed ones at the bottom, dimmed, with their status.
  await app.getByTestId("triage-tab-solutions").check();
  expect(await optionIds(app, "link-option")).toEqual(["E-018", "E-017", "T-031", "T-004", "E-016", "T-041"]);
  const closed = app.locator('[data-testid="link-option"][data-id="E-016"]');
  await expect(closed).toHaveClass(/pick-option--closed/);
  await expect(closed).toContainText("done");
  await app.locator('[data-testid="link-option"][data-id="T-031"]').click();
  expect(await chipIds(app)).toEqual(["P-012", "T-031"]);
  // A click toggles it off and on again.
  await app.locator('[data-testid="link-option"][data-id="E-017"]').click();
  await app.locator('[data-testid="link-option"][data-id="E-017"]').click();
  expect(await chipIds(app)).toEqual(["P-012", "T-031"]);
  await shot(page, "t026-fake-triage-links");

  await app.getByTestId("triage-submit").click();
  await expect(app.getByTestId("triage-dialog")).toHaveCount(0);
  // status: and updated: change in place; the link keys are added at the end of the block.
  await expect.poll(() => readFile(page, S016)).toBe(withStatus(before, "triaged").replace("\n---\n\n", "\nproblem: P-012\nsolution: T-031\n---\n\n"));
  const triaged = column(app, "triaged").locator('[data-id="S-016"]');
  expect(await triaged.getByTestId("card-link").evaluateAll((els) => els.map((e) => [e.textContent, e.className]))).toEqual([
    ["P-012", "parent-chip parent-chip--problem"],
    ["T-031", "parent-chip parent-chip--solution"],
  ]);
});

test("“Triage without links” writes the status and no link keys; a signal's links prefill the dialog and stay", async ({ page }) => {
  const app = await openSignals(page);
  const before = await dropOnTriaged(page, app, "S-016", S016);
  await app.getByTestId("triage-submit").click();
  await expect.poll(() => readFile(page, S016)).toBe(withStatus(before, "triaged"));
  await expect(column(app, "triaged").locator('[data-id="S-016"]')).toBeVisible();

  const linked = await dropOnTriaged(page, app, "S-017", S017);
  expect(await chipIds(app)).toEqual(["P-011"]);
  await expect(app.locator('[data-testid="link-option"][data-id="P-011"]')).toHaveAttribute("data-chosen", "true");
  await expect(app.getByTestId("triage-submit")).toHaveText("Triage");
  await app.getByTestId("triage-submit").click();
  await expect.poll(() => readFile(page, S017)).toBe(withStatus(linked, "triaged"));
});

test("“Duplicate of” S-014 copies its links once; editing them leaves S-014 as it is, and the write carries duplicate_of", async ({ page }) => {
  const app = await openSignals(page);
  const s014 = await readFile(page, S014);
  const before = await dropOnTriaged(page, app, "S-016", S016);
  await app.getByTestId("triage-duplicate-open").click();
  await expect(app.getByTestId("duplicate-filter")).toBeFocused();
  await expect(app.getByTestId("link-list")).toHaveCount(0);
  // Open signals first, triaged ones dimmed at the bottom; S-016 itself is not offered.
  expect(await optionIds(app, "duplicate-option")).toEqual(["S-017", "S-015", "S-014", "S-013"]);
  await expect(app.locator('[data-testid="duplicate-option"][data-id="S-014"]')).toHaveClass(/pick-option--closed/);
  await shot(page, "t026-fake-triage-duplicate-pick");
  // Escape in the list goes back to the links, the dialog stays.
  await page.keyboard.press("Escape");
  await expect(app.getByTestId("link-filter")).toBeFocused();
  await app.getByTestId("triage-duplicate-open").click();
  await page.keyboard.type("S-014");
  await page.keyboard.press("Enter");

  await expect(app.getByTestId("triage-duplicate")).toContainText("S-014");
  await expect(app.getByTestId("triage-duplicate")).toContainText("Cmd+click opened random files");
  expect(await chipIds(app)).toEqual(["P-013", "T-031", "E-017"]);
  await expect(app.getByTestId("triage-copied")).toHaveText("Copied from S-014 once. Edit freely — S-014 stays as it is.");
  await shot(page, "t026-fake-triage-duplicate");

  // Edit the copy; dropping the duplicate keeps the links.
  await app.locator('[data-testid="triage-link"][data-id="T-031"]').getByTestId("triage-link-remove").click();
  expect(await chipIds(app)).toEqual(["P-013", "E-017"]);
  await app.getByTestId("triage-duplicate-remove").click();
  await expect(app.getByTestId("triage-duplicate")).toHaveCount(0);
  await expect(app.getByTestId("triage-copied")).toHaveCount(0);
  expect(await chipIds(app)).toEqual(["P-013", "E-017"]);
  // Picking it again copies its links again, replacing the ones there were.
  await app.getByTestId("triage-duplicate-open").click();
  await app.locator('[data-testid="duplicate-option"][data-id="S-014"]').click();
  expect(await chipIds(app)).toEqual(["P-013", "T-031", "E-017"]);
  await app.locator('[data-testid="triage-link"][data-id="T-031"]').getByTestId("triage-link-remove").click();
  await app.getByTestId("triage-submit").click();

  await expect
    .poll(() => readFile(page, S016))
    .toBe(withStatus(before, "triaged").replace("\n---\n\n", "\nproblem: P-013\nsolution: E-017\nduplicate_of: S-014\n---\n\n"));
  expect(await readFile(page, S014)).toBe(s014);
  await expect(column(app, "triaged").locator('[data-id="S-016"]').getByTestId("card-duplicate")).toHaveText("= S-014");
});

test("Esc, Cancel or a click outside put the card back and write nothing", async ({ page }) => {
  const app = await openSignals(page);
  for (const close of [() => page.keyboard.press("Escape"), () => app.getByTestId("triage-cancel").click(), () => app.getByTestId("triage-dialog-scrim").click({ position: { x: 5, y: 5 } })]) {
    const before = await dropOnTriaged(page, app, "S-016", S016);
    await app.locator('[data-testid="link-option"][data-id="P-012"]').click();
    await close();
    await expect(app.getByTestId("triage-dialog")).toHaveCount(0);
    await expect(column(app, "new").locator('[data-id="S-016"]')).toBeVisible();
    expect(await readFile(page, S016)).toBe(before);
  }
});

test("a signal card shows “= S-014”, three links and “+2”; a click on “= S-014” opens S-014's file; its popover shows the links read-only", async ({ page }) => {
  const app = await openSignals(page);
  const s013 = card(app, "S-013");
  await expect(s013.getByTestId("card-duplicate")).toHaveText("= S-014");
  expect(await s013.locator(".card__chips > *").evaluateAll((els) => els.map((e) => e.textContent))).toEqual(["= S-014", "P-011", "P-012", "P-013", "+2", "use"]);
  await expect(card(app, "S-014").getByTestId("card-link")).toHaveText(["P-013", "T-031", "E-017"]);
  await expect(card(app, "S-014").getByTestId("card-links-more")).toHaveCount(0);
  await shot(page, "t026-fake-signal-chips");

  await s013.getByTestId("card-duplicate").click();
  await expect.poll(() => lastTab(page)).toEqual({ kind: "file", projectId: "delta", path: S014 });
  await card(app, "S-013").getByTestId("card-title").click();
  await expect.poll(() => lastTab(page)).toEqual({ kind: "file", projectId: "delta", path: S013 });

  await s013.click({ button: "right" });
  const popover = app.getByTestId("card-popover");
  await expect(popover).toBeVisible();
  await expect(popover.getByTestId("parent-list")).toHaveCount(0);
  await expect(popover.getByTestId("popover-links").locator(".pop-chips > *")).toHaveText(["= S-014", "P-011", "P-012", "P-013", "T-004", "T-031"]);
  await expect(popover.getByTestId("priority-select")).toBeVisible();
  await shot(page, "t026-fake-signal-popover");
});
