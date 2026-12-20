"use client";

import { useEffect } from "react";
import { guardFileDrops } from "./drag-guard.ts";

export function FileDropGuard() {
  useEffect(() => guardFileDrops(window), []);
  return null;
}
