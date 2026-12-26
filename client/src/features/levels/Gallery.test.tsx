import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { StrictMode } from "react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";

import { loadLevels } from "../../lib/api";
import { best, recordBest } from "../leaderboard/bests";
import { Gallery } from "./Gallery";

const levels = ["Beach", "Skiing", "Space Station"].map((name, i) => ({
  activeRoundId: i === 0 ? "round" : null,
  height: 500,
  id: name.toLowerCase().replace(" ", "-"),
  image: "/image.jpg",
  name,
  targets: [{ id: "waldo", name: "Waldo" }],
  width: 800,
}));
function openGallery() {
  render(
    <StrictMode>
      <MemoryRouter>
        <Gallery />
      </MemoryRouter>
    </StrictMode>,
  );
}
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  localStorage.clear();
});
it("loads once in StrictMode and shows resume, best and unplayed scenes", async () => {
  const fetch = vi.fn().mockResolvedValue(Response.json(levels));
  vi.stubGlobal("fetch", fetch);
  expect(recordBest("skiing", 134000)).toBe(true);
  openGallery();
  expect(
    await screen.findByRole("link", { name: /Resume Beach/ }),
  ).toBeTruthy();
  expect(screen.getByText(/02:14.000/)).toBeTruthy();
  expect(screen.getByText(/No time yet/)).toBeTruthy();
  expect(recordBest("skiing", 150000)).toBe(false);
  expect(best("skiing")).toBe(134000);
  expect(fetch).toHaveBeenCalledTimes(1);
});
it("retries after a catalog failure", async () => {
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValueOnce(
        Response.json({ error: "Unavailable" }, { status: 503 }),
      )
      .mockResolvedValueOnce(Response.json(levels)),
  );
  openGallery();
  await userEvent.click(await screen.findByRole("button", { name: "Retry" }));
  expect(await screen.findByRole("link", { name: /Play Skiing/ })).toBeTruthy();
});
it("ignores invalid and inaccessible storage", () => {
  expect(recordBest("beach", -1)).toBe(false);
  expect(recordBest("beach", Infinity)).toBe(false);
  vi.spyOn(Storage.prototype, "getItem").mockReturnValue("junk");
  expect(best("beach")).toBeNull();
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw Error();
  });
  expect(recordBest("beach", 400)).toBe(false);
});

it("locks catalog reads across tabs and refreshes resume IDs after returning", async () => {
  const request = vi.fn((_name: string, read: () => Promise<unknown>) =>
    read(),
  );
  vi.stubGlobal("navigator", { locks: { request } });
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValueOnce(Response.json(levels))
      .mockResolvedValueOnce(
        Response.json([{ ...levels[0], activeRoundId: null }]),
      ),
  );
  const first = loadLevels();
  expect(loadLevels()).toBe(first);
  expect((await first)[0].activeRoundId).toBe("round");
  expect((await loadLevels())[0].activeRoundId).toBeNull();
  expect(request).toHaveBeenCalledTimes(2);
});

it("loads the catalog when the browser denies a lock", async () => {
  vi.stubGlobal("navigator", {
    locks: { request: vi.fn().mockRejectedValue(Error("Denied")) },
  });
  const fetch = vi.fn().mockResolvedValue(Response.json(levels));
  vi.stubGlobal("fetch", fetch);
  await expect(loadLevels()).resolves.toEqual(levels);
  expect(fetch).toHaveBeenCalledTimes(1);
});

it("does not retry a failed catalog request inside a lock", async () => {
  vi.stubGlobal("navigator", {
    locks: { request: (_name: string, read: () => Promise<unknown>) => read() },
  });
  const fetch = vi.fn().mockRejectedValue(Error("Offline"));
  vi.stubGlobal("fetch", fetch);
  await expect(loadLevels()).rejects.toThrow("Offline");
  expect(fetch).toHaveBeenCalledTimes(1);
});
