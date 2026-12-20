"use client";

import { TelegramLogo, ClockCountdown, DeviceMobile, Globe } from "@phosphor-icons/react";

export function ChannelIcon({ channel }: { channel: string }) {
  switch (channel) {
    case "telegram":
      return <TelegramLogo weight="fill" className="text-tg size-3.5" aria-hidden="true" />;
    case "task":
      return <ClockCountdown weight="duotone" className="size-3.5" aria-hidden="true" />;
    case "miniapp":
      return <DeviceMobile weight="duotone" className="size-3.5" aria-hidden="true" />;
    default:
      return <Globe weight="duotone" className="size-3.5" aria-hidden="true" />;
  }
}
