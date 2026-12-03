import {
  createContext,
  lazy,
  Suspense,
  useContext,
  useState,
  type ReactNode,
} from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api } from "@/services/api";
import { userSchema, type User } from "@/services/contracts";
import { useLocale } from "@/i18n";
import { Button } from "@/components/ui/button";
import { State } from "@/components/surfaces";
import { useWorkspace } from "@/stores/workspace";

const SessionContext = createContext<{
  user: User;
  signOut: () => void;
} | null>(null);
export const useSession = () => {
  const value = useContext(SessionContext);
  if (!value) throw new Error("Session required");
  return value;
};
export const flutterUrl =
  import.meta.env.VITE_FLUTTER_URL || "https://hexora.dev/hexora/";
const Login = lazy(() => import("@/features/auth/login"));
export function SessionProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const { t } = useLocale();
  const [signedIn, setSignedIn] = useState(api.authenticated);
  const signOut = () => {
    try { if (profile.data) sessionStorage.removeItem(`hexora.react.business.${profile.data._id || profile.data.id}`); } catch { /* Optional storage. */ }
    api.setSession(null);
    void queryClient.cancelQueries();
    queryClient.clear();
    useWorkspace.getState().enter("");
    setSignedIn(false);
  };
  api.onExpired = signOut;
  const profile = useQuery({
    queryKey: ["session"],
    enabled: signedIn,
    queryFn: async ({ signal }) =>
      userSchema.parse(await api.request("/auth/profile", { signal })),
    retry: false,
    staleTime: Infinity,
  });
  if (!signedIn)
    return (
      <Suspense fallback={<State>{t("loading")}</State>}>
        <Login
          onLogin={() => {
            queryClient.clear();
            setSignedIn(true);
          }}
        />
      </Suspense>
    );
  if (profile.isPending) return <State>{t("loading")}</State>;
  if (profile.isError)
    return (
      <State error>
        {t("sessionError")}
        <Button onClick={() => void profile.refetch()}>{t("retry")}</Button>
        <Button variant="ghost" onClick={signOut}>
          {t("signOut")}
        </Button>
      </State>
    );
  return (
    <SessionContext.Provider value={{ user: profile.data, signOut }}>
      {children}
    </SessionContext.Provider>
  );
}
