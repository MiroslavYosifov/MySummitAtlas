import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { cache } from "react";
import { registrationLanguage, tutorialStart } from "@/shared/registration";

export function authConfig() {
  const { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } = process.env;
  return SUPABASE_URL && SUPABASE_PUBLISHABLE_KEY ? [SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY] as const : null;
}

export async function authClient() {
  const config = authConfig();
  if (!config) return null;
  const cookieStore = await cookies();
  return createServerClient(...config, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (updates) => {
        // Server Components read cookies. The proxy refreshes them on the response.
        try {
          for (const { name, value, options } of updates) cookieStore.set(name, value, options);
        } catch {}
      },
    },
  });
}

export const getWorkspaceUser = cache(async () => {
  const auth = await authClient();
  if (!auth) return null;
  const { data: { user }, error } = await auth.auth.getUser();
  if (error || !user?.email || !user.email_confirmed_at) return null;
  const name = user.user_metadata.full_name ?? user.user_metadata.name;
  const tutorialRegistration = user.user_metadata.summitStart === tutorialStart;
  return {
    freshStart: tutorialRegistration || user.user_metadata.summitStart === "empty",
    tutorialRegistration,
    language: registrationLanguage(user.user_metadata.summitLanguage),
    userId: user.id,
    email: user.email,
    fullName: typeof name === "string" ? name : null,
  };
});

export async function identity() {
  return (await getWorkspaceUser())?.userId ?? null;
}
