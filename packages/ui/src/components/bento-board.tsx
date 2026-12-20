"use client";

import { createAutoScroller } from "@mosaic/ui/lib/auto-scroll";
import { moveOnto } from "@mosaic/ui/lib/bento";
import { cn } from "@mosaic/ui/lib/utils";
import { MotionConfig } from "motion/react";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";

export type BentoForm = "wide" | "phone";

interface Board {
  form: BentoForm;
  editing: boolean;
  register(id: string, node: HTMLLIElement | null): void;
  /** the dragged tile is now at this point of the page */
  over(id: string, point: { x: number; y: number }): void;
  drop(): void;
  grid(): HTMLUListElement | null;
}

const BoardContext = createContext<Board | null>(null);

export function useBentoBoard(): Board {
  const board = useContext(BoardContext);
  if (!board) throw new Error("A bento tile needs a bento board around it");
  return board;
}

/** four columns wide, two narrow, the order is reported once on drop, a held tile scrolls the screen */
export function BentoBoard({
  ids,
  form,
  editing,
  onOrder,
  children,
  className,
}: {
  ids: readonly string[];
  form: BentoForm;
  editing: boolean;
  onOrder: (ids: string[]) => void;
  /** the tiles in the order given to it */
  children: (order: readonly string[]) => ReactNode;
  className?: string;
}) {
  const [order, setOrder] = useState<string[]>([...ids]);
  const joined = ids.join("\n");
  // what comes from outside wins: another device, the agent, a tile added or removed
  useEffect(() => setOrder(joined === "" ? [] : joined.split("\n")), [joined]);
  const latest = useRef(order);
  latest.current = order;
  const list = useRef<HTMLUListElement>(null);
  const nodes = useRef(new Map<string, HTMLLIElement>());
  // moving onto the tile under the pointer happens once, or two tiles trade places forever
  const entered = useRef<string | null>(null);
  const [scroller] = useState(createAutoScroller);
  useEffect(() => () => scroller.stop(), [scroller]);

  const register = useCallback((id: string, node: HTMLLIElement | null): void => {
    if (node) nodes.current.set(id, node);
    else nodes.current.delete(id);
  }, []);

  const board: Board = {
    form,
    editing,
    grid: () => list.current,
    register,
    over: (id, point) => {
      const grid = list.current;
      if (!grid) return;
      scroller.point(grid, point.y - window.scrollY);
      const frame = grid.getBoundingClientRect();
      const x = point.x - window.scrollX - frame.left;
      const y = point.y - window.scrollY - frame.top;
      // offsets ignore the transforms of tiles still sliding to their new places
      const target = [...nodes.current].find(
        ([other, node]) =>
          other !== id &&
          x >= node.offsetLeft &&
          x < node.offsetLeft + node.offsetWidth &&
          y >= node.offsetTop &&
          y < node.offsetTop + node.offsetHeight,
      )?.[0];
      if (target === undefined) entered.current = null;
      else if (target !== entered.current) {
        entered.current = target;
        setOrder((current) => moveOnto(current, id, target));
      }
    },
    drop: () => {
      scroller.stop();
      entered.current = null;
      if (latest.current.join("\n") !== joined) onOrder(latest.current);
    },
  };

  return (
    <MotionConfig reducedMotion="user">
      <BoardContext value={board}>
        <div className="@container">
          <ul
            ref={list}
            className={cn(
              "relative grid grid-cols-2 gap-3 sm:gap-4",
              form === "wide" && "@3xl:grid-cols-4",
              className,
            )}
          >
            {children(order)}
          </ul>
        </div>
      </BoardContext>
    </MotionConfig>
  );
}
