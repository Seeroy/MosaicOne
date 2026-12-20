"use client";

import type { AccountRights } from "@mosaic/api-client";
import { LimitsField } from "./LimitsField";
import { ModuleRightsField } from "./ModuleRightsField";
import { RightSwitchList } from "./RightSwitchList";
import { SharedKeysField } from "./SharedKeysField";

/** Everything an account may be allowed, the same for an account and for a profile */
export function RightsFields({
  value,
  onChange,
}: {
  value: AccountRights;
  onChange: (value: AccountRights) => void;
}) {
  return (
    <>
      <ModuleRightsField
        value={value.modules}
        onChange={(modules) => onChange({ ...value, modules })}
      />
      <RightSwitchList value={value} onChange={onChange} />
      <SharedKeysField value={value.shared} onChange={(shared) => onChange({ ...value, shared })} />
      <LimitsField value={value.limits} onChange={(limits) => onChange({ ...value, limits })} />
    </>
  );
}
