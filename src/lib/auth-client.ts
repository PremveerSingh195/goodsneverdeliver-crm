import { inferAdditionalFields } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";
import type { CrmBetterAuth } from "./auth";

export const authClient = createAuthClient({
  plugins: [inferAdditionalFields<CrmBetterAuth>()],
});

export const { signIn, signOut, useSession } = authClient;
