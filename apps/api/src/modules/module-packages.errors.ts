import { defineErrorCodes } from "@mosaic/core";
import { HttpStatus } from "@nestjs/common";

export const ModulePackageErrors = defineErrorCodes({
  MODULE_PACKAGE_INVALID: {
    status: HttpStatus.BAD_REQUEST,
    title: "The file is not a valid module package",
  },
  MODULE_INCOMPATIBLE: {
    status: HttpStatus.CONFLICT,
    title: "The module does not fit this hub",
  },
  MODULE_SIGNATURE_UNCONFIRMED: {
    status: HttpStatus.CONFLICT,
    title: "The module has no valid signature and the install is not confirmed",
  },
  MODULE_PERMISSIONS_UNCONFIRMED: {
    status: HttpStatus.CONFLICT,
    title: "The update asks for new rights and they are not confirmed",
  },
  MODULE_INSTALL_FAILED: {
    status: HttpStatus.UNPROCESSABLE_ENTITY,
    title: "The module could not be installed",
  },
  MODULE_HAS_DEPENDENTS: {
    status: HttpStatus.CONFLICT,
    title: "Other modules depend on this one",
  },
  MODULE_TRUST_UNSENT: {
    status: HttpStatus.BAD_GATEWAY,
    title: "The confirmation could not be sent to Telegram",
  },
  MODULE_GRANT_NOT_APPLICABLE: {
    status: HttpStatus.CONFLICT,
    title: "This right is not one the owner can give to this module",
  },
  MODULE_BUILD_CHANGED: {
    status: HttpStatus.CONFLICT,
    title: "The module was built again after it was reviewed",
  },
  MODULE_TRUST_FIXED: {
    status: HttpStatus.CONFLICT,
    title: "The trust level of this module cannot be changed",
  },
});
