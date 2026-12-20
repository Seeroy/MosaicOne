"use client";

import { buttonVariants } from "@mosaic/ui/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@mosaic/ui/components/ui/dropdown-menu";
import { TextAa } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { CHAT_TEXT_SIZES } from "./chat-text.ts";
import { useChatTextSize } from "./useChatTextSize.ts";

export function ChatTextMenu() {
  const t = useTranslations("chatText");
  const { size, choose } = useChatTextSize();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        className={buttonVariants({ variant: "ghost", size: "icon-sm" })}
        aria-label={t("title")}
        title={t("title")}
      >
        <TextAa weight="duotone" aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuGroup>
          <DropdownMenuLabel>{t("title")}</DropdownMenuLabel>
          <DropdownMenuRadioGroup
            value={size}
            onValueChange={(value) => {
              const picked = CHAT_TEXT_SIZES.find((item) => item === value);
              if (picked) choose(picked);
            }}
          >
            {CHAT_TEXT_SIZES.map((item) => (
              <DropdownMenuRadioItem key={item} value={item}>
                {t(`size.${item}`)}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
