"use client";

import { useBentoBoard } from "@mosaic/ui/components/bento-board";
import {
  BENTO_MAX_HEIGHT,
  BENTO_UNIT_REM,
  type BentoSize,
  sizeAfterPull,
} from "@mosaic/ui/lib/bento";
import { cn } from "@mosaic/ui/lib/utils";
import { DotsSixVertical } from "@phosphor-icons/react";
import { motion, useDragControls } from "motion/react";
import {
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  useCallback,
  useRef,
  useState,
} from "react";

// written out because Tailwind only builds the classes it can read
const SPAN = ["col-span-1", "col-span-1", "col-span-2", "col-span-2", "col-span-2"] as const;
const WIDE_SPAN = [
  "@3xl:col-span-1",
  "@3xl:col-span-1",
  "@3xl:col-span-2",
  "@3xl:col-span-3",
  "@3xl:col-span-4",
] as const;
// a tile of a set height is at least that many units of 7.5rem with the gaps between them
const TALL = [
  "",
  "row-span-1 min-h-[7.5rem]",
  "row-span-2 min-h-[15.75rem] sm:min-h-[16rem]",
  "row-span-3 min-h-[24rem] sm:min-h-[24.5rem]",
  "row-span-4 min-h-[32.25rem] sm:min-h-[33rem]",
] as const;

const KEY_STEPS: Record<string, BentoSize> = {
  ArrowLeft: { w: -1, h: 0 },
  ArrowRight: { w: 1, h: 0 },
  ArrowUp: { w: 0, h: -1 },
  ArrowDown: { w: 0, h: 1 },
};

interface Pull {
  x: number;
  y: number;
  width: number;
  height: number;
  column: number;
  unit: number;
  gap: number;
  scale: number;
}

/** while the board is edited it adds a drag handle and a resize corner */
export function BentoItem({
  id,
  size,
  resizeLabel,
  onResize,
  children,
}: {
  id: string;
  size: BentoSize;
  /** names the corner for assistive technology, arrows change the size from the keyboard */
  resizeLabel: string;
  onResize: (size: BentoSize) => void;
  children: (handle: ReactNode) => ReactNode;
}) {
  const board = useBentoBoard();
  const controls = useDragControls();
  const node = useRef<HTMLLIElement | null>(null);
  const pull = useRef<Pull | null>(null);
  const [preview, setPreview] = useState<BentoSize | null>(null);
  const columns = board.form === "wide" ? 4 : 2;
  const shown = preview ?? size;
  const width = Math.min(shown.w, columns);

  const { register } = board;
  const hold = useCallback(
    (element: HTMLLIElement | null) => {
      node.current = element;
      register(id, element);
    },
    [register, id],
  );

  const begin = (event: PointerEvent<HTMLButtonElement>): void => {
    const grid = board.grid();
    const item = node.current;
    if (!grid || !item) return;
    event.preventDefault();
    event.currentTarget.setPointerCapture(event.pointerId);
    const style = getComputedStyle(grid);
    const gap = Number.parseFloat(style.rowGap) || 0;
    const across = style.gridTemplateColumns.split(" ").length;
    const root = Number.parseFloat(getComputedStyle(document.documentElement).fontSize);
    pull.current = {
      x: event.clientX,
      y: event.clientY,
      width: item.offsetWidth,
      height: item.offsetHeight,
      column: (grid.clientWidth - gap * (across - 1)) / across,
      unit: root * BENTO_UNIT_REM,
      gap,
      scale: columns / across,
    };
  };
  const sizeAt = (event: PointerEvent): BentoSize | null => {
    const from = pull.current;
    if (!from) return null;
    return sizeAfterPull({
      ...from,
      start: size,
      columns,
      dx: event.clientX - from.x,
      dy: event.clientY - from.y,
    });
  };
  const end = (event: PointerEvent): void => {
    const next = sizeAt(event);
    pull.current = null;
    setPreview(null);
    if (next && (next.w !== size.w || next.h !== size.h)) onResize(next);
  };
  const press = (event: KeyboardEvent): void => {
    const step = KEY_STEPS[event.key];
    if (!step) return;
    event.preventDefault();
    const next = {
      w: Math.min(columns, Math.max(1, width + step.w)),
      h: Math.min(BENTO_MAX_HEIGHT, Math.max(0, size.h + step.h)),
    };
    if (next.w !== size.w || next.h !== size.h) onResize(next);
  };

  const handle = board.editing && (
    <span
      aria-hidden="true"
      onPointerDown={(event) => controls.start(event)}
      className="text-meta grid size-8 shrink-0 cursor-grab touch-none place-items-center active:cursor-grabbing pointer-coarse:size-11"
    >
      <DotsSixVertical weight="bold" className="size-4" />
    </span>
  );

  return (
    <motion.li
      ref={hold}
      data-widget={id}
      layout={board.editing ? "position" : false}
      drag={board.editing}
      dragListener={false}
      dragControls={controls}
      dragSnapToOrigin
      dragMomentum={false}
      onDrag={(_event, info) => board.over(id, info.point)}
      onDragEnd={board.drop}
      whileDrag={{ scale: 1.02, zIndex: 30 }}
      className={cn(
        "relative min-w-0 list-none",
        SPAN[width],
        board.form === "wide" && WIDE_SPAN[width],
        TALL[shown.h],
      )}
    >
      {/* a set height takes the content out of the flow, so a long list scrolls instead of stretching the row */}
      <div className={cn("flex flex-col", shown.h === 0 ? "h-full" : "absolute inset-0")}>
        {children(handle)}
      </div>
      {board.editing && (
        <button
          type="button"
          aria-label={resizeLabel}
          onPointerDown={begin}
          onPointerMove={(event) => {
            const next = sizeAt(event);
            if (next) setPreview(next);
          }}
          onPointerUp={end}
          onPointerCancel={() => {
            pull.current = null;
            setPreview(null);
          }}
          onKeyDown={press}
          className="focus-visible:ring-ring bg-primary text-primary-foreground absolute -right-1.5 -bottom-1.5 z-10 grid size-7 cursor-nwse-resize touch-none place-items-center rounded-full shadow-md outline-none focus-visible:ring-2 focus-visible:ring-offset-2 pointer-coarse:size-9"
        >
          <span
            aria-hidden="true"
            className="size-2.5 translate-x-[-1px] translate-y-[-1px] rounded-br-[3px] border-r-2 border-b-2 border-current"
          />
        </button>
      )}
    </motion.li>
  );
}
