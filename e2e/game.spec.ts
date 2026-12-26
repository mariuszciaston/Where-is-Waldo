import { test, expect, type Locator, type Page } from "@playwright/test";
import { scenes } from "../server/prisma/scenes.js";

test.beforeAll(async () => {
  const { resetTestDb, db } = await import("../server/test/database.js");
  const { seedScenes } = await import("../server/prisma/scenes.js");
  await resetTestDb();
  await seedScenes(db);
  await db.$disconnect();
});
test("two tabs on first visit share one active round", async ({
  page,
  context,
}) => {
  const tabs = [page, await context.newPage()];
  expect(await context.cookies()).toEqual([]);
  await Promise.all(
    tabs.map(async (tab) => {
      await tab.goto("/play/beach");
      await expect(tab).toHaveURL(/\/rounds\/[^/]+$/);
      await expect(tab.getByRole("application")).toBeVisible();
    }),
  );
  expect(tabs[0].url()).toBe(tabs[1].url());
});

async function bounds(image: Locator) {
  const box = await image.boundingBox();
  if (!box) throw new Error("Missing scene");
  return box;
}

async function checkMarker(
  image: Locator,
  marker: Locator,
  target: { anchorX: number; anchorY: number },
) {
  await expect(marker).toBeVisible();
  await expect
    .poll(async () => {
      const box = await bounds(image);
      const pin = await bounds(marker);
      return Math.max(
        Math.abs(pin.x + pin.width / 2 - box.x - box.width * target.anchorX),
        Math.abs(pin.y + pin.height / 2 - box.y - box.height * target.anchorY),
      );
    })
    .toBeLessThan(1);
}

async function pan(
  page: Page,
  touch: boolean,
  x: number,
  y: number,
  dx: number,
) {
  if (!touch) {
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx, y, { steps: 6 });
    await page.mouse.up();
    return;
  }
  const session = await page.context().newCDPSession(page);
  await session.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x, y }],
  });
  await session.send("Input.dispatchTouchEvent", {
    type: "touchMove",
    touchPoints: [{ x: x + dx, y }],
  });
  await session.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
  await session.detach();
}

for (const scene of scenes) {
  for (const zoom of [false, true]) {
    test(`${scene.name} at ${zoom ? "zoom" : "fit"} restores markers and publishes`, async ({
      page,
      hasTouch,
    }, info) => {
      const touch = !!hasTouch;
      const activate = (item: Locator) => (touch ? item.tap() : item.click());
      const button = (name: string) =>
        page.getByRole("button", { name, exact: true });
      async function capture(name: string) {
        if (process.env.WALDO_SCREENSHOTS && scene.id === "beach" && !zoom)
          await page.screenshot({
            path: `${process.env.WALDO_SCREENSHOTS}/${info.project.name}-${name}.png`,
            fullPage: true,
          });
      }
      const catalog = page.waitForResponse("**/api/levels");
      await page.goto("/");
      expect(await (await catalog).json()).toEqual(
        scenes.map(({ targets, ...level }) => ({
          ...level,
          activeRoundId: null,
          targets: targets
            .map(({ name, id }) => ({ name, id }))
            .sort((a, b) => a.name.localeCompare(b.name)),
        })),
      );
      const play = page.getByRole("link", { name: "Play " + scene.name });
      await expect(play).toBeVisible();
      await page.waitForLoadState("load");
      await capture("gallery");
      const started = page.waitForResponse(
        "**/api/levels/" + scene.id + "/rounds",
      );
      await activate(play);
      expect(await (await started).json()).toEqual({
        id: expect.any(String),
        levelId: scene.id,
        elapsedMs: expect.any(Number),
        status: "active",
        finds: [],
        published: false,
        eligible: false,
      });
      await expect(page.getByRole("application")).toBeVisible();
      await capture("game");
      if (touch) await activate(button("Targets"));
      await expect(
        page.getByText("Found 0 of " + scene.targets.length),
      ).toBeVisible();
      await expect(
        page.getByRole("button", { name: "Reset view" }),
      ).toBeVisible();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      if (touch) await activate(button("Targets"));

      const image = page.getByRole("img", { name: scene.name });
      const fit = await bounds(image);
      for (const [index, target] of scene.targets.entries()) {
        if (zoom) {
          await activate(button("Zoom in"));
          const enlarged = await bounds(image);
          expect(enlarged.width).toBeGreaterThan(fit.width);
          const dx = (target.anchorX < 0.5 ? 1 : -1) * fit.width * 0.22;
          await pan(
            page,
            touch,
            fit.x + fit.width / 2,
            fit.y + fit.height / 2,
            dx,
          );
          await expect
            .poll(async () => Math.abs((await bounds(image)).x - enlarged.x))
            .toBeGreaterThan(10);
          await expect(page.getByRole("dialog")).toHaveCount(0);
        }
        const box = await bounds(image);
        const x = box.x + box.width * target.anchorX;
        const y = box.y + box.height * target.anchorY;
        if (touch) await page.touchscreen.tap(x, y);
        else await page.mouse.click(x, y);
        await expect(page.getByRole("dialog")).toBeVisible();
        if (index === 0) await capture("menu");
        await activate(button(target.name));
        if (index + 1 === scene.targets.length) break;
        const marker = page.getByLabel("Found " + target.name);
        await expect(marker).toBeVisible();
        if (zoom) {
          await activate(button("Reset view"));
          // Hit feedback can wrap onto fewer lines and resize the board.
          const frame = await bounds(page.getByRole("application"));
          await expect
            .poll(async () => {
              const reset = await bounds(image);
              return Math.max(
                Math.abs(reset.width - fit.width),
                Math.abs(reset.height - fit.height),
                Math.abs(reset.x + reset.width / 2 - frame.x - frame.width / 2),
                Math.abs(
                  reset.y + reset.height / 2 - frame.y - frame.height / 2,
                ),
              );
            })
            .toBeLessThan(0.1);
        }
        if (index === 0) {
          const viewport = page.viewportSize()!;
          await page.setViewportSize({
            width: viewport.width + 80,
            height: viewport.height + 80,
          });
          await expect
            .poll(async () => (await bounds(image)).width)
            .not.toBe(fit.width);
          await checkMarker(image, marker, target);
          await page.setViewportSize(viewport);
        }
        await page.reload();
        for (const found of scene.targets.slice(0, index + 1)) {
          await checkMarker(
            image,
            page.getByLabel("Found " + found.name),
            found,
          );
        }
      }
      await expect(page.getByText("Everyone found!")).toBeVisible();
      const time = await page.locator("time").innerText();
      await capture("results");
      await page.getByRole("textbox").fill("Finder");
      await activate(button("Save score"));
      await expect(page.getByText("Score saved")).toBeVisible();
      if (touch && scene.id === "beach" && !zoom) {
        await activate(page.getByRole("link", { name: "Replay" }));
        await page.setViewportSize({ width: 640, height: 320 });
        await activate(button("Targets"));
        const panel = page.getByRole("complementary");
        await expect(panel).toBeVisible();
        await button("Restart").scrollIntoViewIfNeeded();
        await capture("landscape");
        await button("Restart").tap({ trial: true, timeout: 3000 });
        const personal = panel.getByText("Personal best · " + time);
        await personal.scrollIntoViewIfNeeded();
        await expect(personal).toBeInViewport();
      }
    });
  }
}

test("site navigation keeps the current scene and round", async ({
  page,
}, info) => {
  await page.goto("/");
  const nav = page.getByRole("navigation", { name: "Main" });
  const scenesLink = nav.getByRole("link", { name: "Scenes" });
  const scoresLink = nav.getByRole("link", { name: "Leaderboards" });
  await expect(scenesLink).toHaveAttribute("aria-current", "page");
  await page.getByRole("link", { name: "Play Space Station" }).click();
  await expect(page).toHaveURL(/\/rounds\/[^/]+$/);
  const round = page.url();
  await scoresLink.click();
  await expect(scoresLink).toHaveAttribute("aria-current", "page");
  await expect(
    page.getByRole("link", { name: "Space Station" }),
  ).toHaveAttribute("aria-current", "page");
  await expect(page.getByRole("status")).toHaveCount(0);
  if (process.env.WALDO_SCREENSHOTS)
    await page.screenshot({
      path: `${process.env.WALDO_SCREENSHOTS}/${info.project.name}-scores.png`,
      fullPage: true,
    });
  await scenesLink.click();
  await page.getByRole("link", { name: "Resume Space Station" }).click();
  await expect(page).toHaveURL(round);
  await expect(page.getByRole("application")).toBeVisible();
});
