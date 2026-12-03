import "server-only";

import type { GenericOAuthConfig } from "better-auth/plugins";

/**
 * Strava as a sign-in provider. Strava never shares an email address, and
 * Better Auth needs one per user, so Strava runners get a placeholder on the
 * reserved .invalid domain (never mailed), as Better Auth's docs suggest.
 */
export const STRAVA_SCOPES = "read,activity:read,profile:read_all";

export function stravaEmail(athleteId: string | number): string {
  return `strava-${athleteId}@users.mytrails.invalid`;
}

export function stravaProvider(clientId: string, clientSecret: string): GenericOAuthConfig {
  return {
    providerId: "strava",
    clientId,
    clientSecret,
    authorizationUrl: "https://www.strava.com/oauth/authorize",
    tokenUrl: "https://www.strava.com/oauth/token",
    // Strava separates scopes with commas, so they go in as one string.
    scopes: [STRAVA_SCOPES],
    authorizationUrlParams: { approval_prompt: "auto" },
    authentication: "post",
    pkce: false,
    async getUserInfo(tokens) {
      const res = await fetch("https://www.strava.com/api/v3/athlete", {
        headers: { Authorization: `Bearer ${tokens.accessToken}` },
        cache: "no-store",
      });
      if (!res.ok) return null;
      const a = (await res.json()) as { id: number; firstname?: string; lastname?: string; profile?: string };
      return {
        id: String(a.id),
        name: [a.firstname, a.lastname].filter(Boolean).join(" ") || "Strava",
        email: stravaEmail(a.id),
        emailVerified: false,
        image: a.profile && a.profile.startsWith("http") ? a.profile : undefined,
      };
    },
  };
}
