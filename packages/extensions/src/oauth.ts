/** The OAuth of a remote server through the SDK's flow; what it saves is sealed in the row of the server */
import type { OAuthClientProvider } from "@modelcontextprotocol/sdk/client/auth.js";
import type { SecretBox } from "@mosaic/core";
import { z } from "zod";

// loose on purpose: the SDK adds fields of its own, such as the issuer, and wants them back unchanged
const ClientInfo = z.looseObject({
  client_id: z.string(),
  client_secret: z.string().optional(),
});
const Tokens = z.looseObject({
  access_token: z.string(),
  token_type: z.string(),
  refresh_token: z.string().optional(),
});
const OAuthData = z.object({
  client: ClientInfo.optional(),
  tokens: Tokens.optional(),
  verifier: z.string().optional(),
});
export type OAuthData = z.output<typeof OAuthData>;

export function openOAuth(box: SecretBox, sealed: string | null): OAuthData {
  return sealed === null ? {} : OAuthData.parse(JSON.parse(box.open(sealed).plain));
}

export const sealOAuth = (box: SecretBox, data: OAuthData): string =>
  box.seal(JSON.stringify(data));

export interface OAuthStore {
  read(): Promise<OAuthData>;
  write(data: OAuthData): Promise<void>;
}

export class ServerOAuth implements OAuthClientProvider {
  /** where the owner has to go; set when the server asks for a sign-in */
  authorizationUrl: URL | undefined;

  constructor(
    private readonly store: OAuthStore,
    readonly redirectUrl: string,
    private readonly stateValue = "",
  ) {}

  get clientMetadata(): OAuthClientProvider["clientMetadata"] {
    return {
      client_name: "MosaicOne",
      redirect_uris: [this.redirectUrl],
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
      token_endpoint_auth_method: "none",
    };
  }

  state(): string {
    return this.stateValue;
  }

  async clientInformation(): Promise<OAuthData["client"]> {
    return (await this.store.read()).client;
  }

  async saveClientInformation(information: unknown): Promise<void> {
    await this.store.write({ ...(await this.store.read()), client: ClientInfo.parse(information) });
  }

  async tokens(): Promise<OAuthData["tokens"]> {
    return (await this.store.read()).tokens;
  }

  async saveTokens(tokens: unknown): Promise<void> {
    await this.store.write({ ...(await this.store.read()), tokens: Tokens.parse(tokens) });
  }

  redirectToAuthorization(url: URL): void {
    this.authorizationUrl = url;
  }

  async saveCodeVerifier(verifier: string): Promise<void> {
    await this.store.write({ ...(await this.store.read()), verifier });
  }

  async codeVerifier(): Promise<string> {
    const { verifier } = await this.store.read();
    if (verifier === undefined) throw new Error("No sign-in was started");
    return verifier;
  }

  async invalidateCredentials(scope: string): Promise<void> {
    const { client, tokens, verifier } = await this.store.read();
    await this.store.write({
      ...(scope !== "all" && scope !== "client" && client && { client }),
      ...(scope !== "all" && scope !== "tokens" && tokens && { tokens }),
      ...(scope !== "all" && scope !== "verifier" && verifier !== undefined && { verifier }),
    });
  }
}
