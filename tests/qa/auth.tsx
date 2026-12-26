import { createContext, useContext, useEffect, useState } from "react";
import { qa } from "./api";
const Context = createContext<any>({ loading: true });
export function AuthProvider({ children }: any) {
  const [profile, setProfile] = useState<any>(null),
    [error, setError] = useState("");
  useEffect(() => {
    qa("identity")
      .then(setProfile)
      .catch((e) => setError(e.message));
  }, []);
  return (
    <Context.Provider
      value={{
        profile,
        session: profile ? { user: { id: profile.id } } : null,
        loading: !profile && !error,
        error,
        reload: () => {
          qa("identity").then(setProfile);
        },
      }}
    >
      {children}
    </Context.Provider>
  );
}
export const useAuth = () => useContext(Context);
