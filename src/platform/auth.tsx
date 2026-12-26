import { createContext, useContext, useEffect, useState } from "react";
import type { ReactNode } from "react";
import type { Session } from "@supabase/supabase-js";
import { supabase, type Row } from "./api";
type Auth = {
  session: Session | null;
  profile: Row | null;
  loading: boolean;
  error: string;
  reload: () => void;
};
const Context = createContext<Auth>({
  session: null,
  profile: null,
  loading: true,
  error: "",
  reload: () => {},
});
export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null),
    [profile, setProfile] = useState<Row | null>(null),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [revision, setRevision] = useState(0);
  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      return;
    }
    let live = true;
    supabase.auth.getSession().then(({ data, error }) => {
      if (live) {
        setSession(data.session);
        if (error) setError(error.message);
        if (!data.session) setLoading(false);
      }
    });
    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      setSession(next);
      setProfile(null);
      setLoading(!!next);
      if (event === "PASSWORD_RECOVERY" && location.pathname !== "/auth/reset")
        location.assign("/auth/reset");
    });
    return () => {
      live = false;
      data.subscription.unsubscribe();
    };
  }, []);
  useEffect(() => {
    if (!session || !supabase) return;
    let live = true;
    setLoading(true);
    supabase
      .from("profiles")
      .select("*")
      .eq("id", session.user.id)
      .single()
      .then(({ data, error }) => {
        if (!live) return;
        setProfile(data);
        setError(
          error?.message ||
            (!data?.active ? "Account is disabled. Contact the agency." : ""),
        );
        setLoading(false);
      });
    return () => {
      live = false;
    };
  }, [session, revision]);
  return (
    <Context.Provider
      value={{
        session,
        profile,
        loading,
        error,
        reload: () => setRevision((v) => v + 1),
      }}
    >
      {children}
    </Context.Provider>
  );
}
export const useAuth = () => useContext(Context);
