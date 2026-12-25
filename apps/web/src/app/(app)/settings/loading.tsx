import { ModulePending } from "@/shared/modules/ModulePending";

// the old screen must not stay tappable while the next one loads
export default function Loading() {
  return <ModulePending screen />;
}
