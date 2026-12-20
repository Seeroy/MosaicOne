import { AdminOnly, AppError, Audit, Endpoint, RequestContext } from "@mosaic/core";
import { Body, Controller, HttpCode, HttpStatus, Param, Post } from "@nestjs/common";
import { z } from "zod";
import { SessionOnly } from "../auth/token-scope.ts";
import { idParam } from "../http/params.ts";
import { StepUp } from "../security/step-up.decorator.ts";
import { AccountErasure } from "./account-erasure.service.ts";
import { AccountErrors } from "./accounts.errors.ts";
import { DeletedAccountSchema } from "./accounts.schemas.ts";

const DeleteAccountBodySchema = z
  .object({
    /** the name of the account as the list shows it, typed to confirm */
    confirm: z.string(),
  })
  .meta({ id: "DeleteAccountRequest" });

/** The administrator taking another account away with everything it holds (ADR-0081) */
@SessionOnly()
@AdminOnly()
@Controller("accounts")
export class AccountsDeletionController {
  constructor(private readonly erasure: AccountErasure) {}

  @Post(":id/delete")
  @StepUp()
  @Audit({ action: "account.delete", category: "account", resourceType: "account" })
  @HttpCode(HttpStatus.OK)
  @Endpoint({
    operationId: "deleteAccount",
    summary:
      "Delete another account with its data, files, schedules, grants and sign-ins; nothing of it is left but a line without content",
    response: DeletedAccountSchema,
    status: HttpStatus.OK,
    errors: [
      AccountErrors.ACCOUNT_ADMINISTRATOR_KEPT,
      AccountErrors.ACCOUNT_IS_LAST_ADMINISTRATOR,
      AccountErrors.ACCOUNT_DELETE_CONFIRMATION,
    ],
  })
  async delete(
    @Param("id", { schema: idParam }) id: string,
    @Body({ schema: DeleteAccountBodySchema }) body: z.output<typeof DeleteAccountBodySchema>,
  ): Promise<z.output<typeof DeletedAccountSchema>> {
    const wanted = await this.erasure.nameOf(id);
    if (body.confirm.trim().toLowerCase() !== wanted.toLowerCase())
      throw new AppError(AccountErrors.ACCOUNT_DELETE_CONFIRMATION);
    const deleted = await this.erasure.erase(id, {
      kind: "administrator",
      id: RequestContext.userId(),
    });
    // the name of the account is not kept in the trail, only that it was and which one
    RequestContext.auditNote({
      resourceId: id,
      resourceName: `#${id.slice(-4)}`,
      details: deleted,
    });
    return { deleted };
  }
}
