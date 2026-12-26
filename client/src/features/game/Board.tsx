import type { KeyboardEvent, PointerEvent, Ref } from "react";

import {
  useEffectEvent,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

import type { Level, Point, Round } from "../../lib/api";

import { clamp, distance, fit, gesture, project, transform } from "./geometry";

interface Props {
  boardRef?: Ref<HTMLDivElement>;
  finds: Round["finds"];
  level: Level;
  onTarget: (point: null | Point) => void;
  target?: null | Point;
  targetRef?: Ref<HTMLSpanElement>;
}
const middle = { x: 0.5, y: 0.5 };
export function Board({
  boardRef,
  finds,
  level,
  onTarget,
  target,
  targetRef,
}: Props) {
  const frame = useRef<HTMLDivElement>(null);
  const image = useRef<HTMLImageElement>(null);
  useImperativeHandle(boardRef, () => frame.current!, []);
  const [view, setView] = useState(() => fit(level, { height: 0, width: 0 }));
  const [lastCursor, setCursor] = useState(middle);
  // A pointer pan can leave the keyboard position outside the viewport.
  const x = view.left + lastCursor.x * view.width;
  const y = view.top + lastCursor.y * view.height;
  const cursor =
    x < 0 || y < 0 || x > view.frame.width || y > view.frame.height
      ? {
          x: (view.frame.width / 2 - view.left) / view.width,
          y: (view.frame.height / 2 - view.top) / view.height,
        }
      : lastCursor;
  const [selection, setSelection] = useState<null | Point>(null);
  const selected = target === undefined ? selection : target;
  const pointers = useRef(new Map<number, Point>());
  const suppress = useRef(false);

  // Count contacts outside the scene too, but only pan with captured pointers.
  // Reset suppression on the next fresh press, after the last pointerup.
  useLayoutEffect(() => {
    const contacts = new Set<number>();
    function press(event: globalThis.PointerEvent) {
      contacts.add(event.pointerId);
      suppress.current = contacts.size > 1;
    }
    function release(event: globalThis.PointerEvent) {
      contacts.delete(event.pointerId);
    }
    document.addEventListener("pointerdown", press, true);
    document.addEventListener("pointerup", release, true);
    document.addEventListener("pointercancel", release, true);
    return () => {
      document.removeEventListener("pointerdown", press, true);
      document.removeEventListener("pointerup", release, true);
      document.removeEventListener("pointercancel", release, true);
    };
  }, []);

  function select(p: null | Point) {
    if (p) setCursor(p);
    if (target === undefined) setSelection(p);
    onTarget(p);
  }

  function zoom(
    factor: number,
    focus = { x: view.frame.width / 2, y: view.frame.height / 2 },
  ) {
    select(null);
    setView((old) => transform(old, focus, focus, factor));
  }

  const wheel = useEffectEvent((event: WheelEvent) => {
    event.preventDefault();
    zoom(
      Math.exp(-event.deltaY * (event.deltaMode ? 0.04 : 0.002)),
      relative(event, frame.current!),
    );
  });

  const { height, width } = level;
  useLayoutEffect(() => {
    const element = frame.current!;
    function resize() {
      const rect = element.getBoundingClientRect();
      setView((old) => {
        const next = fit(
          { height, width },
          { height: rect.height, width: rect.width },
        );
        if (!old.width) return next;
        const center = {
          x:
            ((old.frame.width / 2 - old.left) / old.width) * next.width +
            next.left,
          y:
            ((old.frame.height / 2 - old.top) / old.height) * next.height +
            next.top,
        };
        return transform(
          next,
          center,
          { x: rect.width / 2, y: rect.height / 2 },
          Math.max(1, old.scale / fit({ height, width }, old.frame).scale),
        );
      });
    }
    resize();
    const observer = new ResizeObserver(resize);
    observer.observe(element);
    const handleWheel = (event: WheelEvent) => wheel(event);
    element.addEventListener("wheel", handleWheel, { passive: false });
    return () => {
      observer.disconnect();
      element.removeEventListener("wheel", handleWheel);
    };
  }, [width, height]);

  function down(event: PointerEvent<HTMLDivElement>) {
    if (event.button !== 0) return;
    const points = pointers.current;
    event.currentTarget.setPointerCapture(event.pointerId);
    points.set(event.pointerId, relative(event, event.currentTarget));
    if (suppress.current || selected) select(null);
  }

  function move(event: PointerEvent<HTMLDivElement>) {
    const points = pointers.current;
    const previous = points.get(event.pointerId);
    if (!previous) return;
    const next = relative(event, event.currentTarget);
    if (!suppress.current && distance(previous, next) < 5) return;
    suppress.current = true;
    const before = gesture(points);
    points.set(event.pointerId, next);
    const after = gesture(points);
    const factor = before.distance ? after.distance / before.distance : 1;
    setView((old) => transform(old, before.center, after.center, factor));
  }

  function end(event: PointerEvent<HTMLDivElement>) {
    const points = pointers.current;
    const first = points.get(event.pointerId);
    if (!first) return;
    points.delete(event.pointerId);
    if (event.type !== "pointerup") {
      suppress.current = true;
      return;
    }
    if (
      !suppress.current &&
      distance(first, relative(event, event.currentTarget)) < 5
    ) {
      select(
        project(
          { x: event.clientX, y: event.clientY },
          image.current!.getBoundingClientRect(),
        ),
      );
    }
  }

  function keyboard(event: KeyboardEvent) {
    const { key } = event;
    if (key === "Enter") {
      event.preventDefault();
      select(cursor);
      return;
    }
    if (key === "Escape") {
      select(null);
      return;
    }
    if (!key.startsWith("Arrow") || !view.width) return;
    event.preventDefault();
    const step = event.shiftKey ? 40 : 4;
    const dx = key === "ArrowLeft" ? -step : key === "ArrowRight" ? step : 0;
    const dy = key === "ArrowUp" ? -step : key === "ArrowDown" ? step : 0;
    const next = {
      x: clamp(cursor.x + dx / view.width, 0, 1),
      y: clamp(cursor.y + dy / view.height, 0, 1),
    };
    setCursor(next);
    if (selected) select(null);
    setView(
      transform(
        view,
        {
          x: view.left + next.x * view.width,
          y: view.top + next.y * view.height,
        },
        { x: view.frame.width / 2, y: view.frame.height / 2 },
        1,
      ),
    );
  }

  return (
    <figure data-board="game-board">
      <div
        aria-description="Move with arrow keys, hold Shift for larger steps. Enter selects and Escape clears."
        aria-label={`Search ${level.name}`}
        data-board="scene"
        onKeyDown={keyboard}
        onLostPointerCapture={end}
        onPointerCancel={end}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={end}
        ref={frame}
        role="application"
        tabIndex={0}
      >
        <div
          data-board="artwork"
          style={{
            height: view.height,
            left: view.left,
            top: view.top,
            width: view.width,
          }}
        >
          <img
            alt={level.name}
            draggable={false}
            ref={image}
            src={level.image}
          />
          {finds.map(({ anchor, targetId }) => (
            <span
              aria-label={`Found ${level.targets.find((t) => t.id === targetId)?.name}`}
              data-board="found-marker"
              key={targetId}
              style={position(anchor)}
            >
              ✓
            </span>
          ))}
          <span
            data-board="reticle"
            data-selected={!!selected}
            ref={targetRef}
            style={position(selected ?? cursor)}
          />
        </div>
      </div>
      <div data-board="zoom-controls">
        <button
          aria-label="Zoom out"
          onClick={() => zoom(1 / 1.5)}
          type="button"
        >
          −
        </button>
        <button aria-label="Zoom in" onClick={() => zoom(1.5)} type="button">
          +
        </button>
        <button
          onClick={() => {
            select(null);
            setCursor(middle);
            setView(fit(level, view.frame));
          }}
          type="button"
        >
          Reset view
        </button>
      </div>
    </figure>
  );
}
function position(point: Point) {
  return { left: point.x * 100 + "%", top: point.y * 100 + "%" };
}

function relative(event: PointerEvent | WheelEvent, frame: HTMLElement) {
  const rect = frame.getBoundingClientRect();
  return { x: event.clientX - rect.left, y: event.clientY - rect.top };
}
