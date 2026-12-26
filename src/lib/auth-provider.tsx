import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import { AuthContext, type AuthContextValue, type Profile } from "./auth";

interface Account {
  owner: string;
  profile: Profile | null;
  isAdmin: boolean;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [account, setAccount] = useState<Account | null>(null);
  const [initializing, setInitializing] = useState(true);
  const revision = useRef(0);
  const user = session?.user ?? null;
  const id = user?.id;
  const current = account?.owner === id ? account : null;
  const loading = initializing || Boolean(id && !current);
  const profile = current?.profile ?? null;
  const isAdmin = current?.isAdmin ?? false;

  const refreshUserData = useCallback(async () => {
    const version = ++revision.current;
    if (!isSupabaseConfigured || !id) {
      setAccount(null);
      return;
    }
    const result: Account = { owner: id, profile: null, isAdmin: false };
    try {
      const [details, membership] = await Promise.all([
        supabase
          .from("profiles")
          .select("id,email,full_name,phone")
          .eq("id", id)
          .abortSignal(AbortSignal.timeout(10000))
          .maybeSingle(),
        supabase
          .from("admin_users")
          .select("user_id")
          .eq("user_id", id)
          .abortSignal(AbortSignal.timeout(10000))
          .maybeSingle(),
      ]);
      if (!details.error && details.data?.id === id) result.profile = details.data;
      // The server checks membership through RLS. Never grant UI access from
      // cached attributes, a matching email, or a failed permissions request.
      if (!membership.error && membership.data?.user_id === id && version === revision.current) {
        const { data, error } = await supabase.auth.getUser();
        result.isAdmin = !error && data.user?.id === id && Boolean(data.user.email_confirmed_at);
      }
    } catch {
      result.isAdmin = false;
    }
    if (version === revision.current) setAccount(result);
  }, [id]);

  useEffect(() => {
    if (!isSupabaseConfigured) {
      setInitializing(false);
      return;
    }
    const recover = () => {
      if (window.location.pathname !== "/reset-password")
        window.location.replace("/reset-password" + window.location.hash);
    };
    if (new URLSearchParams(window.location.hash.slice(1)).get("type") === "recovery") recover();
    // INITIAL_SESSION and subsequent changes come from a single ordered source.
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, next) => {
      setSession(next);
      setInitializing(false);
      setAccount((old) => (next && old?.owner === next.user.id ? old : null));
      if (event === "PASSWORD_RECOVERY") recover();
    });
    return () => subscription.unsubscribe();
  }, []);

  const invalidatePending = useCallback(() => {
    revision.current++;
  }, []);

  useEffect(() => {
    void refreshUserData();
    return invalidatePending;
  }, [refreshUserData, session?.access_token, invalidatePending]);

  const signOut = useCallback(async () => {
    invalidatePending();
    setSession(null);
    setAccount(null);
    await supabase.auth.signOut();
  }, [invalidatePending]);

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user,
      profile,
      isAdmin,
      loading,
      refreshUserData,
      signOut,
    }),
    [session, user, profile, isAdmin, loading, refreshUserData, signOut],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
