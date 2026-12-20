"use client";

import { useSyncExternalStore } from "react";
import { createListeners } from "../../shared/hooks/listeners.ts";

const KEY = "mosaic.notifications.sound";
const listeners = createListeners();

function soundEnabled(): boolean {
  try {
    return localStorage.getItem(KEY) !== "off";
  } catch {
    return true;
  }
}

function setSound(enabled: boolean): void {
  try {
    localStorage.setItem(KEY, enabled ? "on" : "off");
  } catch {
    // blocked storage keeps the default
  }
  listeners.emit();
}

/** Whether a notification that arrives in a hidden tab makes a sound; kept in this browser */
export function useSound(): readonly [boolean, (enabled: boolean) => void] {
  return [useSyncExternalStore(listeners.subscribe, soundEnabled, () => true), setSound] as const;
}

let audio: HTMLAudioElement | null = null;

export function playSound(): void {
  if (!soundEnabled()) return;
  audio ??= new Audio("/sounds/notification.mp3");
  audio.currentTime = 0;
  // a browser refuses sound until the owner has touched the page
  void audio.play().catch(() => undefined);
}
