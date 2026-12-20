import { defineErrorCodes } from "@mosaic/core";
import { HttpStatus } from "@nestjs/common";

export const AgentErrors = defineErrorCodes({
  AI_SHARED_LIMIT_SPENT: {
    status: HttpStatus.PAYMENT_REQUIRED,
    title: "The monthly limit on the shared AI keys is spent",
  },
  AI_SHARED_TOKENS_SPENT: {
    status: HttpStatus.PAYMENT_REQUIRED,
    title: "The monthly tokens on the shared AI keys are used up",
  },
  AI_SHARED_MODEL_NOT_ALLOWED: {
    status: HttpStatus.FORBIDDEN,
    title: "This shared model is not given to your account",
  },
  TOOL_CALL_NOT_PENDING: {
    status: HttpStatus.CONFLICT,
    title: "This action is no longer waiting for a decision",
  },
  CONVERSATION_BUSY: {
    status: HttpStatus.CONFLICT,
    title: "An answer is still being written",
  },
  AGENT_RUN_INTERRUPTED: {
    status: HttpStatus.CONFLICT,
    title: "The answer was cut short because the service stopped or restarted",
  },
  AGENT_RUN_COST_LIMIT: {
    status: HttpStatus.PAYMENT_REQUIRED,
    title: "The answer was stopped at the cost limit of one answer",
  },
  AGENT_TOOL_ERROR_REPEATED: {
    status: HttpStatus.CONFLICT,
    title: "The run was stopped: a tool kept failing with the same error",
  },
  CONVERSATION_PART_MOVED: {
    status: HttpStatus.CONFLICT,
    title: "This part of the conversation is no longer the current one",
  },
  REGENERATE_NOT_ALLOWED: {
    status: HttpStatus.CONFLICT,
    title: "This answer cannot be made again",
  },
  TOOL_CALL_NOT_UNDOABLE: {
    status: HttpStatus.CONFLICT,
    title: "This action can no longer be undone",
  },
  VIEW_ACTION_STALE: {
    status: HttpStatus.CONFLICT,
    title: "This button is out of date",
  },
  AI_BUDGET_CONFIRM_REQUIRED: {
    status: HttpStatus.CONFLICT,
    title: "The spending limit is used up: confirm that this request may be answered",
  },
  AI_BUDGET_SPENT: {
    status: HttpStatus.PAYMENT_REQUIRED,
    title: "The spending limit of AI is used up",
  },
  AI_MODULE_LIMIT_SPENT: {
    status: HttpStatus.PAYMENT_REQUIRED,
    title: "The spending limit of this module is used up",
  },
  AI_AUTOMATION_LIMIT_SPENT: {
    status: HttpStatus.PAYMENT_REQUIRED,
    title: "The spending limit of this automation is used up",
  },
  AI_MODULE_TOKENS_SPENT: {
    status: HttpStatus.TOO_MANY_REQUESTS,
    title: "The module has used up its tokens for today",
  },
  AI_IMAGE_LIMIT_SPENT: {
    status: HttpStatus.TOO_MANY_REQUESTS,
    title: "The pictures of today are used up",
  },
  VIEW_UNAVAILABLE: {
    status: HttpStatus.CONFLICT,
    title: "This view cannot be shown",
  },
  AI_SEARCH_NO_TOOLS: {
    status: HttpStatus.CONFLICT,
    title: "The model of the search cannot call tools",
  },
  HOME_BOARD_FULL: {
    status: HttpStatus.CONFLICT,
    title: "The main screen has no room for another widget",
  },
  HOME_WIDGET_TOOL_NOT_READ: {
    status: HttpStatus.BAD_REQUEST,
    title: "A widget may only call tools that read",
  },
  HOME_WIDGET_SOURCE_UNAVAILABLE: {
    status: HttpStatus.CONFLICT,
    title: "A tool the widget reads is not available",
  },
  HOME_WIDGET_SOURCE_FAILED: {
    status: HttpStatus.BAD_GATEWAY,
    title: "A tool the widget reads has failed",
  },
  AI_REFUSED_IN_WIDGET: {
    status: HttpStatus.CONFLICT,
    title: "A tool the widget reads asks a model, a widget may not",
  },
  HOME_WIDGET_TOO_SLOW: {
    status: HttpStatus.GATEWAY_TIMEOUT,
    title: "A tool the widget reads did not answer in time",
  },
  HOME_WIDGET_DATA_MISMATCH: {
    status: HttpStatus.CONFLICT,
    title: "The data no longer has the shape the widget expects",
  },
  HOME_WIDGET_DATA_TOO_LARGE: {
    status: HttpStatus.CONFLICT,
    title: "There is too much data for the widget",
  },
  PAGE_NOT_HTML: {
    status: HttpStatus.CONFLICT,
    title: "Only an HTML artifact can be a widget",
  },
  PAGE_ACCESS_OUTDATED: {
    status: HttpStatus.CONFLICT,
    title: "The page or the data it asks for has changed, it has to be allowed again",
  },
  PAGE_STORAGE_FULL: {
    status: HttpStatus.CONFLICT,
    title: "The storage of the page is full",
  },
});
