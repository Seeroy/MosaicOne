import { AppError, CommonErrors, redact } from "@mosaic/core";
import { InstallError } from "@mosaic/module-runtime";
import { ModulePackageErrors } from "./module-packages.errors.ts";

/** The refusals of the runtime as catalog errors, so the interface can explain each of them */
function toAppError(error: InstallError): AppError {
  const failure = error.failure;
  switch (failure) {
    case "invalid":
      return new AppError(ModulePackageErrors.MODULE_PACKAGE_INVALID, {
        detail: redact(error.message),
        cause: error,
      });
    case "incompatible":
      return new AppError(ModulePackageErrors.MODULE_INCOMPATIBLE, {
        detail: redact(error.message),
        cause: error,
      });
    case "unsigned":
    case "bad_signature":
    case "publisher_changed":
      return new AppError(ModulePackageErrors.MODULE_SIGNATURE_UNCONFIRMED, {
        params: { reason: failure },
        cause: error,
      });
    case "permissions_widened":
      return new AppError(ModulePackageErrors.MODULE_PERMISSIONS_UNCONFIRMED, { cause: error });
    case "failed":
      return new AppError(ModulePackageErrors.MODULE_INSTALL_FAILED, {
        detail: redact(error.message),
        cause: error,
      });
    case "not_found":
      return new AppError(CommonErrors.NOT_FOUND, { cause: error });
    case "has_dependents":
      return new AppError(ModulePackageErrors.MODULE_HAS_DEPENDENTS, {
        params: { modules: error.subjects.join(", ") },
        cause: error,
      });
    case "trust_fixed":
      return new AppError(ModulePackageErrors.MODULE_TRUST_FIXED, { cause: error });
    case "not_grantable":
      return new AppError(ModulePackageErrors.MODULE_GRANT_NOT_APPLICABLE, { cause: error });
    default:
      return failure satisfies never;
  }
}

/** so a raw runtime error never reaches the generic handler */
export async function translated<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (error: unknown) {
    throw error instanceof InstallError ? toAppError(error) : error;
  }
}
