/** how much of a code the list shows, to tell invitations apart and never enough to use one */
export const INVITE_PREFIX_LENGTH = 5;

export type InviteState = "active" | "used" | "expired" | "revoked";

export function inviteState(
  invite: { revokedAt: Date | null; expiresAt: Date; uses: number; maxUses: number },
  now: Date,
): InviteState {
  if (invite.revokedAt) return "revoked";
  if (invite.uses >= invite.maxUses) return "used";
  return invite.expiresAt.getTime() <= now.getTime() ? "expired" : "active";
}
