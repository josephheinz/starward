import { useCallback, useRef, useState } from "react";

export type View = { x: number; y: number; s: number };

const MIN = 0.3;
const MAX = 2.5;
const clamp = (s: number) => Math.min(MAX, Math.max(MIN, s));

/** zoom by factor while keeping screen point (px, py) fixed */
function zoomAt(v: View, px: number, py: number, factor: number): View {
  const s = clamp(v.s * factor);
  const k = s / v.s;
  return { s, x: px - (px - v.x) * k, y: py - (py - v.y) * k };
}

/**
 * Pan/zoom for a viewport element. Drag pans, wheel/pinch zooms at the cursor.
 * `initial` places the content the first time the viewport mounts.
 */
export function usePanZoom(initial: (w: number, h: number) => View) {
  const [view, setView] = useState<View>({ x: 0, y: 0, s: 1 });
  const el = useRef<HTMLDivElement | null>(null);
  const initialRef = useRef(initial);

  const ref = useCallback((node: HTMLDivElement | null) => {
    if (!node) return;
    el.current = node;
    setView(initialRef.current(node.clientWidth, node.clientHeight));

    const pointers = new Map<number, { x: number; y: number }>();
    let moved = false;
    let start = { x: 0, y: 0 };
    let pinchDist = 0;

    const local = (e: { clientX: number; clientY: number }) => {
      const r = node.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };

    const onWheel = (e: WheelEvent) => {
      // let scrollable lists inside panels scroll natively
      if ((e.target as Element).closest("[data-scroll]")) return;
      e.preventDefault();
      const p = local(e);
      // pinch gestures arrive as ctrl+wheel with small deltas
      const factor = Math.exp(-e.deltaY * (e.ctrlKey ? 0.01 : 0.0015));
      setView((v) => zoomAt(v, p.x, p.y, factor));
    };

    const onDown = (e: PointerEvent) => {
      // buttons and inputs never pan, so clicking them can't nudge the map
      if (e.button !== 0 || (e.target as Element).closest("[data-no-pan], button, input, select, textarea, a")) return;
      pointers.set(e.pointerId, local(e));
      if (pointers.size === 1) {
        moved = false;
        start = local(e);
      }
      if (pointers.size === 2) {
        const [a, b] = [...pointers.values()];
        pinchDist = Math.hypot(a.x - b.x, a.y - b.y);
      }
      node.style.cursor = "grabbing";
    };

    const onMove = (e: PointerEvent) => {
      const prev = pointers.get(e.pointerId);
      if (!prev) return;
      const p = local(e);
      if (pointers.size === 1) {
        // ignore jitter until the pointer clearly drags, then catch up in one step
        if (!moved && Math.hypot(p.x - start.x, p.y - start.y) <= 4) return;
        const from = moved ? prev : start;
        moved = true;
        setView((v) => ({ ...v, x: v.x + p.x - from.x, y: v.y + p.y - from.y }));
      } else if (pointers.size === 2) {
        moved = true;
        const other = [...pointers.entries()].find(([id]) => id !== e.pointerId)![1];
        const dist = Math.hypot(p.x - other.x, p.y - other.y);
        const mid = { x: (p.x + other.x) / 2, y: (p.y + other.y) / 2 };
        if (pinchDist > 0) setView((v) => zoomAt(v, mid.x, mid.y, dist / pinchDist));
        pinchDist = dist;
      }
      pointers.set(e.pointerId, p);
    };

    const onUp = (e: PointerEvent) => {
      pointers.delete(e.pointerId);
      pinchDist = 0;
      if (pointers.size === 0) node.style.cursor = "";
    };

    // swallow the click that ends a drag so nodes don't get selected
    const onClick = (e: MouseEvent) => {
      if (!moved) return;
      e.stopPropagation();
      e.preventDefault();
      moved = false;
    };

    node.addEventListener("wheel", onWheel, { passive: false });
    node.addEventListener("pointerdown", onDown);
    node.addEventListener("click", onClick, true);
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    return () => {
      node.removeEventListener("wheel", onWheel);
      node.removeEventListener("pointerdown", onDown);
      node.removeEventListener("click", onClick, true);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
    };
  }, []);

  /** zoom around the viewport center */
  const zoom = useCallback((factor: number) => {
    const n = el.current;
    if (!n) return;
    setView((v) => zoomAt(v, n.clientWidth / 2, n.clientHeight / 2, factor));
  }, []);

  const reset = useCallback((fn: (w: number, h: number) => View) => {
    const n = el.current;
    if (n) setView(fn(n.clientWidth, n.clientHeight));
  }, []);

  return { ref, view, zoom, reset };
}
