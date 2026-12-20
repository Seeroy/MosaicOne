"use client";

import { type RefObject, useEffect, useRef } from "react";
import type { useChat } from "./useChat";
import { useRevealMessage } from "./useRevealMessage";

export function useStickToEnd(
  chat: ReturnType<typeof useChat>,
  textSize: string,
): {
  end: RefObject<HTMLDivElement | null>;
  scroller: RefObject<HTMLDivElement | null>;
  content: RefObject<HTMLDivElement | null>;
  onScroll: () => void;
} {
  const end = useRef<HTMLDivElement>(null);
  const scroller = useRef<HTMLDivElement>(null);

  // follow the end while streaming, until the owner scrolls up
  const stuck = useRef(true);
  const onScroll = (): void => {
    const element = scroller.current;
    if (element)
      stuck.current = element.scrollHeight - element.scrollTop - element.clientHeight < 80;
  };
  const length = chat.messages.length;
  const text = chat.live?.text ?? "";
  const cardCount = chat.cards.length;
  const toolCount = chat.live?.tools.length ?? 0;
  const waiting = chat.live?.retry?.attempt;
  useRevealMessage(
    scroller,
    stuck,
    chat.target,
    chat.messages.some((message) => message.id === chat.target),
  );
  useEffect(() => {
    if (stuck.current) end.current?.scrollIntoView({ block: "end" });
  }, [length, text, cardCount, toolCount, waiting, textSize]);
  // text appears after its chunk arrives and the input grows, both move the end
  const content = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const observer = new ResizeObserver(() => {
      if (stuck.current) end.current?.scrollIntoView({ block: "end" });
    });
    if (content.current) observer.observe(content.current);
    if (scroller.current) observer.observe(scroller.current);
    return () => observer.disconnect();
  }, []);

  return { end, scroller, content, onScroll };
}
