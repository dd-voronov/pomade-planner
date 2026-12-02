// T-031 on pomade-kit's fake host (fixture test/fixtures/workspace.ts): every column of every area
// collapses from the ‹ in its header and expands on a click; a collapsed main column keeps its place
// among the open ones; drops onto a collapsed column land, and are refused, as on an open one; the
// collapsed state is kept per area and project across a reload. Screenshots of each area.

import { expect, test, type FrameLocator, type Page } from "@playwright/test";

import { BOARD_URL, HARNESS_PORT } from "../playwright.config";
import { SAMPLE_TICKETS, ticketFile, ticketPath } from "../test/fixtures/backlog";
import { card, column, drag, idsIn } from "./fixtures/board";
import { shot } from "./fixtures/screens";

const ALPHA = "Projects/alpha/private/roadmap";

function harness(project: string): string {
  const params = new URLSearchParams({ app: BOARD_URL, surface: "tab", route: "board", project });
  return `http://localhost:${HARNESS_PORT}/index.html?${params.toString()}`;
}

function alphaPath(id: string): string {
  const spec = SAMPLE_TICKETS.find((t) => t.id === id);
  if (!spec) throw new Error(id);
  return `${ALPHA}/${ticketPath(spec)}`;
}

const frame = (page: Page): FrameLocator => page.frameLocator("#stage iframe >> nth=0");
const writeFile = (page: Page, path: string, content: string) => page.evaluate(([p, c]) => window.fakeHost.writeFile(p, c), [path, content] as const);
const readFile = (page: Page, path: string) => page.evaluate((p) => window.fakeHost.readFile(p), path);
const reloadFrame = (page: Page) =>
  page.evaluate(() => {
    const f = window.mounted?.iframe;
    if (f) f.src = f.src;
  });
/** The columns' fade has ended: a screenshot shows them at rest. */
const settle = (page: Page) => page.evaluate(() => new Promise((done) => setTimeout(done, 200)));
const viewState = (page: Page) => page.evaluate(() => window.fakeHost.state["board.view.alpha"]);

async function openArea(page: Page, area: "signals" | "problems" | "solutions"): Promise<FrameLocator> {
  await page.goto(harness("alpha"));
  const app = frame(page);
  await expect(app.getByTestId("board")).toBeVisible();
  await app.getByTestId(`area-${area}`).click();
  await expect(app.getByTestId("board")).toHaveAttribute("data-area", area);
  return app;
}

/** Each column's status, collapsed state and box, left to right. */
const layout = (app: FrameLocator) =>
  app.getByTestId("column").evaluateAll((els) =>
    els.map((e) => {
      const r = e.getBoundingClientRect();
      return { status: e.getAttribute("data-status"), collapsed: e.getAttribute("data-collapsed"), x: r.x, width: r.width };
    }),
  );

/** Every column, in order, the same 8px from the next; open ones 264px wide, collapsed ones 40px. */
async function expectEvenlySpaced(app: FrameLocator): Promise<void> {
  const cols = await layout(app);
  for (const c of cols) expect(c.width, c.status ?? "").toBe(c.collapsed === "true" ? 40 : 264);
  for (let i = 1; i < cols.length; i++) {
    const prev = cols[i - 1];
    const cur = cols[i];
    if (prev && cur) expect(cur.x - (prev.x + prev.width), `${prev.status} → ${cur.status}`).toBe(8);
  }
}

/** The header's buttons sit at its right edge, 8px in, whatever else the header holds. */
async function expectCollapseAtRightEdge(app: FrameLocator, status: string): Promise<void> {
  const collapse = column(app, status).getByTestId("column-collapse");
  await expect(collapse, `${status} has a ‹`).toBeVisible();
  const col = await column(app, status).boundingBox();
  const button = await collapse.boundingBox();
  expect((col?.x ?? 0) + (col?.width ?? 0) - ((button?.x ?? 0) + (button?.width ?? 0))).toBe(8);
}

test.use({ viewport: { width: 1920, height: 760 } });

let pageErrors: Error[] = [];

test.beforeEach(({ page }) => {
  pageErrors = [];
  page.on("pageerror", (e) => pageErrors.push(e));
});

test.afterEach(() => {
  expect(pageErrors).toEqual([]);
});

test.describe("every column collapses", () => {
  test("Problems: each open column has ‹ at its header's right edge; a collapsed main column keeps its place; kept across a reload", async ({ page }) => {
    const app = await openArea(page, "problems");
    const statuses = ["backlog", "grooming", "planned", "delivering", "review", "reviewed"];
    for (const s of statuses) {
      await expect(column(app, s).getByTestId("column-collapse")).toHaveAccessibleName(new RegExp(`^Collapse `));
      await expectCollapseAtRightEdge(app, s);
      // At rest the ‹ is unfilled, like the + beside it.
      await expect(column(app, s).getByTestId("column-collapse")).toHaveCSS("background-color", "rgba(0, 0, 0, 0)");
    }
    await expect(column(app, "grooming").getByTestId("column-collapse")).toHaveAttribute("data-tip", "Collapse Grooming");

    await column(app, "grooming").getByTestId("column-collapse").click();
    await column(app, "review").getByTestId("column-collapse").click();
    await expect(column(app, "grooming")).toHaveAttribute("data-collapsed", "true");
    await expect(column(app, "review")).toHaveAttribute("data-collapsed", "true");
    await expect(column(app, "grooming").getByTestId("column-count")).toHaveText("1");
    await expect(column(app, "grooming").getByTestId("column-label")).toHaveText("Grooming");
    // In place: the order is the area's, collapsed or not.
    expect((await layout(app)).map((c) => [c.status, c.collapsed])).toEqual([
      ["backlog", "false"],
      ["grooming", "true"],
      ["planned", "false"],
      ["delivering", "false"],
      ["review", "true"],
      ["reviewed", "false"],
      ["done", "true"],
      ["dropped", "true"],
      ["parked", "true"],
    ]);
    await expectEvenlySpaced(app);
    await expect.poll(() => viewState(page)).toEqual({ area: "problems", toggled: { problems: ["grooming", "review"] } });
    await shot(page, "t031-fake-problems-mixed");

    await reloadFrame(page);
    await expect(column(app, "grooming")).toHaveAttribute("data-collapsed", "true");
    await expect(column(app, "review")).toHaveAttribute("data-collapsed", "true");
    await expect(column(app, "planned")).toHaveAttribute("data-collapsed", "false");

    await column(app, "grooming").getByTestId("column-expand").click();
    await expect(column(app, "grooming")).toHaveAttribute("data-collapsed", "false");
    expect(await idsIn(app, "grooming")).toEqual(["P-002"]);
    await expect.poll(() => viewState(page)).toEqual({ area: "problems", toggled: { problems: ["review"] } });
  });

  test("Signals: every column collapses, Needs you too — no + in the header, ‹ still at its right edge; a drag onto a collapsed Needs you is refused", async ({ page }) => {
    const app = await openArea(page, "signals");
    await writeFile(page, `${ALPHA}/S-002-signal.md`, ticketFile({ id: "S-002", kind: "signal", title: "Reminder fired twice after wake", status: "needs-owner", priority: "P1" }));
    await expect(card(app, "S-002")).toBeVisible();
    for (const s of ["new", "delegated", "needs-owner", "triaged"]) await expectCollapseAtRightEdge(app, s);
    await column(app, "on-hold").getByTestId("column-expand").click();
    await expectCollapseAtRightEdge(app, "on-hold");

    await column(app, "needs-owner").getByTestId("column-collapse").click();
    await column(app, "delegated").getByTestId("column-collapse").click();
    expect((await layout(app)).map((c) => [c.status, c.collapsed])).toEqual([
      ["new", "false"],
      ["delegated", "true"],
      ["needs-owner", "true"],
      ["triaged", "false"],
      ["on-hold", "false"],
      ["dismissed", "true"],
    ]);
    await expectEvenlySpaced(app);
    await shot(page, "t031-fake-signals-mixed");

    const path = alphaPath("S-001");
    const before = await readFile(page, path);
    await drag(page, card(app, "S-001"), column(app, "needs-owner"), async () => {
      await expect(column(app, "needs-owner")).toHaveAttribute("data-refused", "true");
      await expect(app.getByTestId("drop-refusal")).toHaveText(/Only the session moves a signal to Needs you/);
      await expect(column(app, "needs-owner")).toHaveCSS("opacity", "0.4");
      await settle(page);
      await shot(page, "t031-fake-signals-collapsed-refused");
    });
    await expect(column(app, "needs-owner").getByTestId("column-count")).toHaveText("1");
    await page.evaluate(() => new Promise((done) => setTimeout(done, 300)));
    expect(await readFile(page, path)).toBe(before);

    // A drop onto a collapsed column that takes it lands there; the column stays collapsed.
    await drag(page, card(app, "S-001"), column(app, "delegated"), async () => {
      await expect(column(app, "delegated")).toHaveAttribute("data-over", "true");
      await settle(page);
      await shot(page, "t031-fake-signals-collapsed-over");
    });
    await expect(column(app, "delegated").getByTestId("column-count")).toHaveText("1");
    await expect(column(app, "delegated")).toHaveAttribute("data-collapsed", "true");
    await expect.poll(() => readFile(page, path)).toContain("status: delegated");
  });

  test("Solutions: an epic onto a collapsed Backlog is refused; a task lands there; the + of the open columns still opens the create form", async ({ page }) => {
    const app = await openArea(page, "solutions");
    for (const s of ["backlog", "planned", "in-progress", "review", "reviewed"]) await expectCollapseAtRightEdge(app, s);
    await column(app, "backlog").getByTestId("column-collapse").click();
    await column(app, "reviewed").getByTestId("column-collapse").click();
    await expectEvenlySpaced(app);
    await shot(page, "t031-fake-solutions-mixed");

    const epic = alphaPath("E-001");
    const epicBefore = await readFile(page, epic);
    await drag(page, card(app, "E-001"), column(app, "backlog"), async () => {
      await expect(column(app, "backlog")).toHaveAttribute("data-refused", "true");
      await expect(app.getByTestId("drop-refusal")).toHaveText("Epics can't be in Backlog");
      // Nothing else is lit: the columns the card crossed have faded back.
      await expect(column(app, "planned")).toHaveAttribute("data-over", "false");
      await settle(page);
      await shot(page, "t031-fake-solutions-collapsed-refused");
    });
    await expect(column(app, "in-progress").locator('[data-id="E-001"]')).toBeVisible();
    expect(await readFile(page, epic)).toBe(epicBefore);

    await expect(column(app, "backlog").getByTestId("column-count")).toHaveText("1");
    await drag(page, card(app, "T-001"), column(app, "backlog"));
    await expect(column(app, "backlog").getByTestId("column-count")).toHaveText("2");
    await expect.poll(() => readFile(page, alphaPath("T-001"))).toContain("status: backlog");
    await expect(column(app, "backlog")).toHaveAttribute("data-collapsed", "true");

    // The collapsed column's + is gone with its header; an open one's still opens the form under it.
    await expect(column(app, "backlog").getByTestId("column-add")).toHaveCount(0);
    await column(app, "planned").getByTestId("column-add").click();
    await expect(app.getByTestId("create-form")).toBeVisible();
    await shot(page, "t031-fake-solutions-create");
    await page.keyboard.press("Escape");
    await expect(app.getByTestId("create-form")).toHaveCount(0);

    // Kept per area: Problems' columns are untouched.
    await app.getByTestId("area-problems").click();
    await expect(column(app, "backlog")).toHaveAttribute("data-collapsed", "false");
    await expect(column(app, "reviewed")).toHaveAttribute("data-collapsed", "false");
    await expect.poll(() => viewState(page)).toEqual({ area: "problems", toggled: { solutions: ["backlog", "reviewed"] } });
  });
});
