import { defineErrorCodes } from "@mosaic/core";
import { HttpStatus } from "@nestjs/common";

export const TelegramErrors = defineErrorCodes({
  TELEGRAM_TOKEN_REJECTED: {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    title: "Telegram refused the token",
  },
  TELEGRAM_UNREACHABLE: {
    status: HttpStatus.BAD_GATEWAY,
    title: "Telegram is not answering",
  },
  TELEGRAM_BOT_OFF: {
    status: HttpStatus.CONFLICT,
    title: "The bot is off",
  },
  TELEGRAM_TOPICS_OFF: {
    status: HttpStatus.CONFLICT,
    title: "The bot has no topics in the private chat",
  },
  TELEGRAM_WEBHOOK_NEEDS_HTTPS: {
    status: HttpStatus.CONFLICT,
    title: "A webhook needs https",
  },
  TELEGRAM_MINIAPP_URL_INVALID: {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    title: "The Mini App address will not work",
  },
  TELEGRAM_FILE_TOO_LARGE: {
    status: HttpStatus.PAYLOAD_TOO_LARGE,
    title: "The file is too large for the bot",
  },
  TELEGRAM_FILE_UNAVAILABLE: {
    status: HttpStatus.BAD_GATEWAY,
    title: "The file did not come from Telegram",
  },
});

export const telegramFailureCode = (reason: "rejected" | "unreachable") =>
  reason === "rejected"
    ? TelegramErrors.TELEGRAM_TOKEN_REJECTED
    : TelegramErrors.TELEGRAM_UNREACHABLE;
