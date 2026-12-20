import { ARTIFACT_CALLS, ARTIFACT_PARAMS, type ArtifactCallDeps } from "../artifact-calls.ts";
import { type GatewayContext, type Handler, method } from "./method.ts";

const artifactDeps = ({ grants, services }: GatewayContext): ArtifactCallDeps => ({
  grants,
  sink: services.artifacts,
  ownerGrants: services.ownerGrants,
  audit: services.audit,
});

export const ARTIFACT_HANDLERS = {
  "artifacts.create": method(ARTIFACT_PARAMS.create, (gateway, params) =>
    ARTIFACT_CALLS.create(artifactDeps(gateway), params),
  ),
  "artifacts.update": method(ARTIFACT_PARAMS.update, (gateway, params) =>
    ARTIFACT_CALLS.update(artifactDeps(gateway), params),
  ),
  "artifacts.get": method(ARTIFACT_PARAMS.get, (gateway, params) =>
    ARTIFACT_CALLS.get(artifactDeps(gateway), params),
  ),
  "artifacts.list": method(ARTIFACT_PARAMS.list, (gateway, params) =>
    ARTIFACT_CALLS.list(artifactDeps(gateway), params),
  ),
} satisfies Record<string, Handler>;
