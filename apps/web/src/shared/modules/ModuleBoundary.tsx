"use client";

import { Component, type ReactNode } from "react";

export class ModuleBoundary extends Component<
  { fallback: ReactNode; children: ReactNode },
  { error: boolean }
> {
  override state = { error: false };

  static getDerivedStateFromError(): { error: boolean } {
    return { error: true };
  }

  override render(): ReactNode {
    return this.state.error ? this.props.fallback : this.props.children;
  }
}
