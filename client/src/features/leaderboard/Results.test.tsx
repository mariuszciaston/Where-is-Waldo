import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";

import type { Round } from "../../lib/api";

import { best, recordBest } from "./bests";
import { Leaderboard } from "./Leaderboard";
import { Results } from "./Results";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  localStorage.clear();
});
function finish(changes: Partial<Round> = {}) {
  const round: Round = {
    elapsedMs: 7500,
    eligible: true,
    finds: [],
    id: "run",
    levelId: "beach",
    published: false,
    status: "finished",
    ...changes,
  };
  render(
    <MemoryRouter>
      <Results round={round} />
    </MemoryRouter>,
  );
}
it("saves only the name even when local storage writes fail", async () => {
  vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
    throw Error();
  });
  let postBody = "";
  vi.stubGlobal("fetch", async (path: string, init: RequestInit) => {
    expect(path).toBe("/api/rounds/run/score");
    expect(init.method).toBe("POST");
    postBody = String(init.body);
    return Response.json({ elapsedMs: 7500, name: "Ada" });
  });
  finish();
  expect(screen.getByText("00:07.500")).toBeTruthy();
  expect(
    screen.getByRole("textbox", { name: "Public display name" }),
  ).toBeTruthy();
  expect(screen.getByText(/storage unavailable/i)).toBeTruthy();
  await userEvent.type(screen.getByRole("textbox"), " Ada ");
  await userEvent.click(screen.getByRole("button", { name: "Save score" }));
  expect(JSON.parse(postBody)).toEqual({ name: "Ada" });
  expect(await screen.findByText(/Score saved/)).toBeTruthy();
});
it("never overwrites a best when reads fail", () => {
  recordBest("beach", 1000);
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
    throw Error();
  });
  const write = vi.spyOn(Storage.prototype, "setItem");
  finish();
  expect(write).not.toHaveBeenCalled();
  expect(screen.getByText(/storage unavailable/i)).toBeTruthy();
});
it("records a personal best even when skipping", async () => {
  finish();
  await userEvent.click(screen.getByRole("button", { name: "Skip" }));
  expect(screen.queryByRole("textbox")).toBeNull();
  expect(best("beach")).toBe(7500);
});
it("recognizes an already published result", () => {
  finish({ eligible: false, published: true });
  expect(screen.getByText(/Score saved/)).toBeTruthy();
  expect(screen.queryByRole("textbox")).toBeNull();
});
it("keeps a faster best on a nonqualifying finish", () => {
  recordBest("beach", 1000);
  finish({ eligible: false });
  expect(screen.queryByRole("textbox")).toBeNull();
  expect(screen.getByText(/00:01.000/)).toBeTruthy();
  expect(best("beach")).toBe(1000);
});
it("retries a lost request and explains displacement", async () => {
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockRejectedValueOnce(Error())
      .mockResolvedValueOnce(
        Response.json({ error: "Score displaced" }, { status: 409 }),
      ),
  );
  finish();
  await userEvent.type(screen.getByRole("textbox"), "Ada");
  await userEvent.click(screen.getByText("Save score"));
  await userEvent.click(await screen.findByText("Retry"));
  expect(await screen.findByText(/took your spot/i)).toBeTruthy();
  expect(screen.queryByRole("textbox")).toBeNull();
});
it("retries rankings, displays names as text and switches to an empty scene", async () => {
  let failed = false;
  const paths: string[] = [];
  vi.stubGlobal("fetch", async (path: string) => {
    if (path === "/api/levels")
      return Response.json([
        { id: "beach", name: "Beach" },
        { id: "ski", name: "Skiing" },
      ]);
    paths.push(path);
    if (!failed) {
      failed = true;
      throw Error();
    }
    return Response.json(
      path === "/api/levels/beach/scores"
        ? [{ elapsedMs: 7500, name: "<i>Ada</i>" }]
        : [],
    );
  });
  render(
    <MemoryRouter initialEntries={["/scores/beach"]}>
      <Routes>
        <Route element={<Leaderboard />} path="/scores/:levelId" />
      </Routes>
    </MemoryRouter>,
  );
  await userEvent.click(await screen.findByText("Retry"));
  expect(await screen.findByText("<i>Ada</i>")).toBeTruthy();
  expect(screen.getByText("00:07.500")).toBeTruthy();
  await userEvent.click(screen.getByText("Skiing"));
  expect(await screen.findByText(/No scores yet/)).toBeTruthy();
  expect(paths.at(-1)).toBe("/api/levels/ski/scores");
  expect(screen.queryByText("<i>Ada</i>")).toBeNull();
});
