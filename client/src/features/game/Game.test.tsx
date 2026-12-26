import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { StrictMode } from "react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, expect, it, vi } from "vitest";

import { Game } from "./Game";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

async function chooseLastTarget() {
  select();
  await userEvent.click(screen.getByRole("button", { name: "Two" }));
}

function Path() {
  return <output>{useLocation().pathname}</output>;
}
function select(clientX = 150) {
  const scene = screen.getByRole("application");
  scene.setPointerCapture = vi.fn();
  const args = { button: 0, clientX, clientY: 100, pointerId: 1 };
  fireEvent.pointerDown(scene, args);
  fireEvent.pointerUp(scene, args);
}
function setup(path = "/play/park") {
  const startCalls: string[] = [];
  const guessCalls: string[] = [];
  const level = {
    activeRoundId: null,
    height: 400,
    id: "park",
    image: "/park.jpg",
    name: "Park",
    targets: [
      { id: "one", name: "One" },
      { id: "two", name: "Two" },
    ],
    width: 800,
  };
  const round = {
    elapsedMs: 500,
    eligible: false,
    finds: [{ anchor: { x: 0.1, y: 0.2 }, targetId: "one" }],
    id: "first",
    levelId: "park",
    published: false,
    status: "active",
  };
  let resolve!: () => void;
  let reject!: () => void;
  const promise = new Promise<void>((success, failure) => {
    resolve = success;
    reject = failure;
  });
  const decode = { promise, reject, resolve };
  const load = vi.fn(() => decode.promise);
  vi.stubGlobal(
    "Image",
    class {
      decode = load;
    },
  );
  vi.stubGlobal(
    "ResizeObserver",
    class {
      disconnect = vi.fn();
      observe = vi.fn();
    },
  );
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(
    new DOMRect(0, 0, 400, 200),
  );
  const network = {
    conflict: false,
    cookies: true,
    lost: false,
    offline: false,
  };
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string, init: RequestInit) => {
      if (network.offline) throw new TypeError();
      if (url === "/api/levels") return Response.json([level]);
      if (!network.cookies) return Response.json({}, { status: 401 });
      if (url === "/api/levels/park/rounds") startCalls.push(url);
      if (url.endsWith("/restart")) round.id = "second";
      if (url.endsWith("/guesses")) {
        guessCalls.push(String(init.body));
        if (network.conflict) return Response.json({}, { status: 409 });
        if (!network.lost) return Response.json({ hit: false, round });
        round.status = "finished";
        round.elapsedMs = 7500;
        round.finds.push({ anchor: { x: 0.4, y: 0.5 }, targetId: "two" });
        throw new TypeError();
      }
      return Response.json(round);
    }),
  );
  render(
    <StrictMode>
      <MemoryRouter initialEntries={[path]}>
        <Path />
        <Routes>
          <Route element={<Game />} path="/play/:levelId" />
          <Route element={<Game />} path="/rounds/:id" />
        </Routes>
      </MemoryRouter>
    </StrictMode>,
  );
  async function resolveDecode() {
    await waitFor(() => expect(load).toHaveBeenCalled());
    await act(async () => decode.resolve());
  }
  return {
    decode,
    guessCalls,
    load,
    network,
    resolveDecode,
    round,
    startCalls,
  };
}

it("waits for decode and reconciles a lost final response without resubmitting", async () => {
  const { guessCalls, load, network, resolveDecode, startCalls } = setup();
  network.lost = true;
  await waitFor(() => expect(load).toHaveBeenCalled());
  expect(startCalls).toHaveLength(0);
  await resolveDecode();
  expect(await screen.findByText("Found 1 of 2")).toBeTruthy();
  expect(await screen.findByText("/rounds/first")).toBeTruthy();
  expect(startCalls).toHaveLength(1);
  await chooseLastTarget();
  expect(await screen.findByText("00:07.500")).toBeTruthy();
  expect(guessCalls).toHaveLength(1);
});
it("dismisses on Escape and outside, retargets and supports keyboard guesses", async () => {
  const { guessCalls, resolveDecode } = setup();
  await resolveDecode();
  const board = await screen.findByRole("application");
  select();
  expect(screen.queryByRole("button", { name: "One" })).toBeNull();
  await userEvent.keyboard("{Escape}");
  expect(document.activeElement).toBe(board);
  select();
  fireEvent.pointerDown(document.body);
  fireEvent.pointerUp(document.body);
  expect(screen.queryByRole("button", { name: "Two" })).toBeNull();
  select();
  select(200);
  await userEvent.keyboard("{Enter}");
  expect(await screen.findByText("Try again")).toBeTruthy();
  expect(JSON.parse(guessCalls[0])).toEqual({
    targetId: "two",
    x: 0.5,
    y: 0.5,
  });
  expect(document.activeElement).toBe(board);
  await userEvent.keyboard("{Enter}{Enter}");
  await waitFor(() => expect(guessCalls).toHaveLength(2));
});
it("restores time away, keeps finds offline and refreshes on conflict", async () => {
  const { network, resolveDecode, round, startCalls } = setup("/rounds/first");
  round.elapsedMs = 65000;
  await resolveDecode();
  expect(await screen.findByText(/^01:05/)).toBeTruthy();
  expect(startCalls).toHaveLength(0);
  network.offline = true;
  await chooseLastTarget();
  expect(await screen.findByRole("alert")).toBeTruthy();
  expect(screen.getByLabelText("Found One")).toBeTruthy();
  network.offline = false;
  round.elapsedMs = 125000;
  await userEvent.click(screen.getByText("Retry"));
  expect(await screen.findByText(/^02:05/)).toBeTruthy();
  round.elapsedMs = 185000;
  fireEvent.focus(window);
  expect(await screen.findByText(/^03:05/)).toBeTruthy();
  network.conflict = true;
  round.status = "abandoned";
  await chooseLastTarget();
  expect(await screen.findByText(/abandoned/i)).toBeTruthy();
});
it("retries a failed decode before starting and explains cookie failures", async () => {
  const { decode, load, network, startCalls } = setup();
  await waitFor(() => expect(load).toHaveBeenCalled());
  await act(async () => decode.reject());
  expect(await screen.findByRole("alert")).toBeTruthy();
  expect(startCalls).toHaveLength(0);
  load.mockResolvedValue(undefined);
  network.cookies = false;
  await userEvent.click(screen.getByText("Retry"));
  expect(await screen.findByText(/cookies/i)).toBeTruthy();
});
it("confirms restart before replacing the URL", async () => {
  const { resolveDecode } = setup();
  await resolveDecode();
  vi.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValue(true);
  await userEvent.click(await screen.findByText("Restart"));
  expect(screen.getByText("/rounds/first")).toBeTruthy();
  await userEvent.click(screen.getByText("Restart"));
  expect(await screen.findByText("/rounds/second")).toBeTruthy();
});

it("restores finished URLs without starting and decodes afresh on replay", async () => {
  const { load, resolveDecode, round, startCalls } = setup("/rounds/first");
  round.status = "finished";
  round.elapsedMs = 7500;
  expect(await screen.findByText("00:07.500")).toBeTruthy();
  expect(load).not.toHaveBeenCalled();
  expect(startCalls).toHaveLength(0);
  round.id = "second";
  round.status = "active";
  await userEvent.click(screen.getByText("Replay"));
  await resolveDecode();
  expect(await screen.findByText("/rounds/second")).toBeTruthy();
  expect(startCalls).toHaveLength(1);
});

it("suppresses overlapping menu touches and accepts a fresh tap", async () => {
  const { guessCalls, resolveDecode, round } = setup();
  round.finds = [];
  await resolveDecode();
  await screen.findByRole("application");
  select();
  const first = screen.getByRole("button", { name: "One" });
  const second = screen.getByRole("button", { name: "Two" });
  const a = { pointerId: 2, pointerType: "touch" };
  const b = { pointerId: 3, pointerType: "touch" };
  fireEvent.pointerDown(first, a);
  fireEvent.pointerDown(second, b);
  fireEvent.pointerUp(document, a);
  fireEvent.click(first);
  fireEvent.pointerUp(document, b);
  fireEvent.click(second);
  expect(guessCalls).toHaveLength(0);
  await chooseLastTarget();
  expect(guessCalls).toHaveLength(1);
});

it("respects an explicit miss when another tab found the target", async () => {
  const { resolveDecode, round } = setup();
  round.finds = [];
  await resolveDecode();
  await screen.findByRole("application");
  round.finds.push({ anchor: { x: 0.4, y: 0.5 }, targetId: "two" });
  await chooseLastTarget();
  expect(await screen.findByLabelText("Found Two")).toBeTruthy();
  expect(screen.getByText("Try again")).toBeTruthy();
});
