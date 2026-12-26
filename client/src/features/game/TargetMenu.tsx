import { useLayoutEffect, useRef } from "react";

import type { Point, Target } from "../../lib/api";

import { targetPortrait } from "./characters";
import { clamp } from "./geometry";

interface Props {
  onClose: () => void;
  onPick: (id: string) => void;
  point: Point;
  remaining: Target[];
}

export function TargetMenu({ onClose, onPick, point, remaining }: Props) {
  const menu = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const panel = menu.current!;
    panel.querySelector("button")?.focus({ preventScroll: true });
    let contact: number | undefined;
    function press(event: PointerEvent) {
      // Unmount before either overlapping press can generate a click.
      if (contact !== undefined || !panel.contains(event.target as Node)) {
        onClose();
        return;
      }
      contact = event.pointerId;
    }
    function release(event: PointerEvent) {
      if (contact === event.pointerId) contact = undefined;
    }
    function escape(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    document.addEventListener("pointerdown", press, true);
    document.addEventListener("pointerup", release, true);
    document.addEventListener("pointercancel", release, true);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", press, true);
      document.removeEventListener("pointerup", release, true);
      document.removeEventListener("pointercancel", release, true);
      document.removeEventListener("keydown", escape);
    };
  }, [onClose]);
  useLayoutEffect(() => {
    const panel = menu.current!;
    panel.style.maxHeight = "";
    panel.removeAttribute("data-compact");
    const { height, width } = panel.getBoundingClientRect();
    if (window.innerWidth < 768) {
      panel.style.bottom = "8px";
      panel.style.left = (window.innerWidth - width) / 2 + "px";
      panel.style.top = "auto";
      if (window.innerHeight - point.y < 130) panel.dataset.compact = "true";
      panel.style.maxHeight =
        Math.max(68, window.innerHeight - point.y - 30) + "px";
    } else {
      const x =
        point.x + 24 + width > window.innerWidth - 8
          ? point.x - width - 24
          : point.x + 24;
      panel.style.bottom = "auto";
      panel.style.left = clamp(x, 8, window.innerWidth - width - 8) + "px";
      panel.style.top =
        clamp(point.y - height / 2, 8, window.innerHeight - height - 8) + "px";
    }
  }, [point, remaining]);
  return (
    <div
      aria-label="Who did you find?"
      data-game="menu"
      ref={menu}
      role="dialog"
    >
      <b>Who did you find?</b>
      {remaining.map((target) => {
        const portrait = targetPortrait(target.name);
        return (
          <button key={target.id} onClick={() => onPick(target.id)}>
            {portrait && <img alt="" src={portrait} />}
            {target.name}
          </button>
        );
      })}
      <button aria-label="Close" onClick={onClose}>
        ×
      </button>
    </div>
  );
}
