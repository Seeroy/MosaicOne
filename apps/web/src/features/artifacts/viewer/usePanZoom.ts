import { type KeyboardEvent, type PointerEvent, useEffect, useRef, useState } from "react";
import { FITTED, keepInside, type PanZoom, type Point, zoomAt } from "./zoom.ts";

const DOUBLE_TAP_SCALE = 2.5;
const KEY_STEP = 80;

/** Drag, pinch, wheel, double click and keys over one picture */
export function usePanZoom() {
  const [stage, setStage] = useState<HTMLDivElement | null>(null);
  const picture = useRef<HTMLImageElement>(null);
  const pointers = useRef(new Map<number, Point>());
  const [view, setView] = useState<PanZoom>(FITTED);

  const fromCentre = (client: Point): Point => {
    const box = stage?.getBoundingClientRect();
    return box
      ? { x: client.x - box.left - box.width / 2, y: client.y - box.top - box.height / 2 }
      : { x: 0, y: 0 };
  };
  const change = (next: (current: PanZoom) => PanZoom): void =>
    setView((current) => {
      const image = picture.current;
      if (!stage || !image) return current;
      return keepInside(
        next(current),
        { width: image.offsetWidth, height: image.offsetHeight },
        { width: stage.clientWidth, height: stage.clientHeight },
      );
    });
  const zoom = (factor: number, at: Point = { x: 0, y: 0 }): void =>
    change((current) => zoomAt(current, factor, at));
  const move = (x: number, y: number): void =>
    change((current) => ({ ...current, x: current.x + x, y: current.y + y }));

  // React listens to the wheel passively, and a pinch on a trackpad would zoom the whole page
  const onWheel = useRef<(event: WheelEvent) => void>(() => {});
  onWheel.current = (event) => {
    event.preventDefault();
    zoom(
      Math.exp(-event.deltaY / (event.ctrlKey ? 100 : 400)),
      fromCentre({ x: event.clientX, y: event.clientY }),
    );
  };
  useEffect(() => {
    if (!stage) return;
    const listen = (event: WheelEvent): void => onWheel.current(event);
    stage.addEventListener("wheel", listen, { passive: false });
    return () => stage.removeEventListener("wheel", listen);
  }, [stage]);

  const onPointerDown = (event: PointerEvent<HTMLDivElement>): void => {
    event.currentTarget.setPointerCapture(event.pointerId);
    pointers.current.set(event.pointerId, { x: event.clientX, y: event.clientY });
  };
  const onPointerMove = (event: PointerEvent<HTMLDivElement>): void => {
    const before = pointers.current.get(event.pointerId);
    if (!before) return;
    const now = { x: event.clientX, y: event.clientY };
    const other = [...pointers.current].find(([id]) => id !== event.pointerId)?.[1];
    pointers.current.set(event.pointerId, now);
    if (!other) return move(now.x - before.x, now.y - before.y);
    const was = Math.hypot(before.x - other.x, before.y - other.y);
    const is = Math.hypot(now.x - other.x, now.y - other.y);
    if (was > 0) zoom(is / was, fromCentre({ x: (now.x + other.x) / 2, y: (now.y + other.y) / 2 }));
  };
  const onPointerEnd = (event: PointerEvent<HTMLDivElement>): void => {
    pointers.current.delete(event.pointerId);
  };

  const keys: Record<string, () => void> = {
    "+": () => zoom(1.5),
    "=": () => zoom(1.5),
    "-": () => zoom(1 / 1.5),
    "0": () => setView(FITTED),
    ArrowLeft: () => move(KEY_STEP, 0),
    ArrowRight: () => move(-KEY_STEP, 0),
    ArrowUp: () => move(0, KEY_STEP),
    ArrowDown: () => move(0, -KEY_STEP),
  };
  const onKeyDown = (event: KeyboardEvent): void => {
    const action = keys[event.key];
    if (!action || event.metaKey || event.ctrlKey) return;
    event.preventDefault();
    action();
  };

  return {
    view,
    picture,
    stageRef: setStage,
    zoom,
    fit: () => setView(FITTED),
    onKeyDown,
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp: onPointerEnd,
      onPointerCancel: onPointerEnd,
      onDoubleClick: (event: { clientX: number; clientY: number }) =>
        view.scale > 1
          ? setView(FITTED)
          : zoom(DOUBLE_TAP_SCALE, fromCentre({ x: event.clientX, y: event.clientY })),
    },
  };
}
