import { AppError, Audit, Endpoint, RequestContext } from "@mosaic/core";
import { Body, Controller, HttpCode, HttpStatus, Post } from "@nestjs/common";
import { z } from "zod";
import { SessionOnly } from "../auth/token-scope.ts";
import { StepUp } from "../security/step-up.decorator.ts";
import { AccountErasure } from "./account-erasure.service.ts";
import { AccountErrors } from "./accounts.errors.ts";
import { DeletedAccountSchema } from "./accounts.schemas.ts";

const DeleteOwnAccountBodySchema = z
  .object({
    /** the word typed to confirm: "delete" or "удалить" */
    confirm: z.string(),
  })
  .meta({ id: "DeleteOwnAccountRequest" });

/** The word that confirms taking one's own account away */
const OWN_CONFIRMATIONS: readonly string[] = ["delete", "удалить"];

/** A person deleting their own account with all it holds (ADR-0081) */
@SessionOnly()
@Controller("account")
export class AccountDeletionController {
  constructor(private readonly erasure: AccountErasure) {}

  @Post("delete")
  @StepUp()
  // the account and its audit lines go away with it, what is kept is one line without content
  @Audit({ action: "account.delete", category: "account", resourceType: "account" })
  @HttpCode(HttpStatus.OK)
  @Endpoint({
    operationId: "deleteOwnAccount",
    summary:
      "Delete this account with its data, files, schedules, grants and sign-ins at once; nothing of it is left but a line without content",
    response: DeletedAccountSchema,
    status: HttpStatus.OK,
    errors: [
      AccountErrors.ACCOUNT_IS_LAST_ADMINISTRATOR,
      AccountErrors.ACCOUNT_DELETE_CONFIRMATION,
    ],
  })
  async deleteOwn(
    @Body({ schema: DeleteOwnAccountBodySchema }) body: z.output<typeof DeleteOwnAccountBodySchema>,
  ): Promise<z.output<typeof DeletedAccountSchema>> {
    if (!OWN_CONFIRMATIONS.includes(body.confirm.trim().toLowerCase()))
      throw new AppError(AccountErrors.ACCOUNT_DELETE_CONFIRMATION);
    const userId = RequestContext.userId();
    const deleted = await this.erasure.erase(userId, { kind: "self" });
    // the account that would own this entry is gone
    RequestContext.auditNote({ nothing: true });
    return { deleted };
  }
}
