import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";

import { Board } from "./Board";
import { project } from "./geometry";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it("projects transformed pixels and rejects letterboxing and empty images", () => {
  const rect = new DOMRect(10, 30, 400, 200);
  expect(project({ x: 110, y: 130 }, rect)).toEqual({ x: 0.25, y: 0.5 });
  expect(project({ x: 5, y: 130 }, rect)).toBeNull();
  expect(project({ x: 0, y: 0 }, new DOMRect())).toBeNull();
});

function setup() {
  const onTarget = vi.fn();
  let resize: () => void;
  vi.stubGlobal(
    "ResizeObserver",
    class {
      disconnect = vi.fn();
      observe = vi.fn();
      constructor(callback: () => void) {
        resize = callback;
      }
    },
  );
  render(
    <Board
      finds={[{ anchor: { x: 0.25, y: 0.5 }, targetId: "one" }]}
      level={{
        activeRoundId: null,
        height: 800,
        id: "park",
        image: "/park.jpg",
        name: "Park",
        targets: [{ id: "one", name: "One" }],
        width: 1600,
      }}
      onTarget={onTarget}
    />,
  );
  const viewport = screen.getByRole("application");
  const image = screen.getByRole("img");
  const layer = image.parentElement!;
  const measure = (width: number) => {
    vi.spyOn(viewport, "getBoundingClientRect").mockReturnValue(
      new DOMRect(10, 30, width, 200),
    );
    act(() => resize());
  };
  measure(400);
  vi.spyOn(image, "getBoundingClientRect").mockReturnValue(
    new DOMRect(10, 30, 400, 200),
  );
  viewport.setPointerCapture = vi.fn();
  const pointer = (pointerId: number, clientX: number) => ({
    clientX,
    clientY: 130,
    pointerId,
  });
  return { layer, measure, onTarget, pointer, viewport };
}

it("resizes markers and suppresses taps throughout a pinch", () => {
  const { layer, measure, onTarget, pointer, viewport } = setup();
  const marker = screen.getByLabelText("Found One");
  measure(200);
  expect(marker.style.left).toBe("25%");
  expect(layer.style.width).toBe("200px");
  fireEvent.pointerDown(viewport, pointer(1, 60));
  fireEvent.pointerDown(viewport, pointer(2, 160));
  fireEvent.pointerMove(viewport, pointer(2, 260));
  expect(layer.style.width).toBe("400px");
  expect(parseFloat(layer.style.left) + 400 * 0.5).toBeCloseTo(150);
  fireEvent.pointerUp(viewport, pointer(2, 260));
  fireEvent.pointerUp(viewport, pointer(1, 60));
  expect(onTarget).not.toHaveBeenCalledWith(
    expect.objectContaining({ x: expect.any(Number) }),
  );
});
it("preserves wheel focus, clamps drags and resets", () => {
  const { layer, onTarget, pointer, viewport } = setup();
  fireEvent.wheel(viewport, { clientX: 110, clientY: 130, deltaY: -100 });
  const width = parseFloat(layer.style.width);
  expect(width).toBeGreaterThan(400);
  expect(parseFloat(layer.style.left) + width * 0.25).toBeCloseTo(100);
  fireEvent.pointerDown(viewport, pointer(1, 110));
  fireEvent.pointerMove(viewport, pointer(1, 800));
  fireEvent.pointerUp(viewport, pointer(1, 800));
  expect(layer.style.left).toBe("0px");
  expect(onTarget).not.toHaveBeenCalledWith(expect.anything());
  fireEvent.click(screen.getByText("Reset view"));
  expect(layer.style.width).toBe("400px");
  fireEvent.pointerDown(viewport, pointer(1, 110));
  fireEvent.pointerUp(viewport, pointer(1, 110));
  expect(onTarget).toHaveBeenLastCalledWith({ x: 0.25, y: 0.5 });
});
it("pans to reach the edge with the keyboard and clears selection", () => {
  const { layer, onTarget, viewport } = setup();
  fireEvent.click(screen.getByLabelText("Zoom in"));
  for (let i = 0; i < 60; i++)
    fireEvent.keyDown(viewport, { key: "ArrowRight", shiftKey: true });
  fireEvent.keyDown(viewport, { key: "Enter" });
  expect(onTarget).toHaveBeenLastCalledWith({ x: 1, y: 0.5 });
  expect(
    parseFloat(layer.style.left) + parseFloat(layer.style.width),
  ).toBeCloseTo(400);
  fireEvent.keyDown(viewport, { key: "Escape" });
  expect(onTarget).toHaveBeenLastCalledWith(null);
});

it("suppresses canceled pinch pointers until all lift, then accepts a fresh tap", () => {
  const { onTarget, pointer, viewport } = setup();
  fireEvent.pointerDown(viewport, pointer(1, 110));
  fireEvent.pointerDown(viewport, pointer(2, 120));
  fireEvent.pointerCancel(viewport, pointer(2, 120));
  fireEvent.pointerUp(viewport, pointer(1, 110));
  expect(onTarget).not.toHaveBeenCalledWith(expect.anything());
  fireEvent.pointerDown(viewport, pointer(3, 110));
  fireEvent.pointerUp(viewport, pointer(3, 110));
  expect(onTarget).toHaveBeenLastCalledWith({ x: 0.25, y: 0.5 });
});

it("suppresses overlapping touches on controls until every finger lifts", () => {
  const { onTarget, pointer, viewport } = setup();
  const control = screen.getByLabelText("Zoom in");
  const touch = (id: number) => ({ ...pointer(id, 110), pointerType: "touch" });
  fireEvent.pointerDown(viewport, touch(1));
  fireEvent.pointerDown(control, touch(2));
  fireEvent.pointerUp(viewport, touch(1));
  fireEvent.pointerDown(viewport, touch(3));
  fireEvent.pointerUp(control, touch(2));
  fireEvent.pointerUp(viewport, touch(3));
  expect(onTarget).not.toHaveBeenCalledWith(expect.anything());
  fireEvent.pointerDown(viewport, touch(4));
  fireEvent.pointerUp(viewport, touch(4));
  expect(onTarget).toHaveBeenLastCalledWith({ x: 0.25, y: 0.5 });
});
