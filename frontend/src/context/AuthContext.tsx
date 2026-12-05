import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
} from "react";
import { supabase } from "@/lib/supabase";
import {
  signIn,
  signOut,
  getSession,
  fetchProfile,
  onAuthStateChange,
} from "@/lib/auth";
import type { User, LoginRequest } from "@/types";

interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (credentials: LoginRequest) => Promise<User>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUserState] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Restore session from Supabase on mount
  useEffect(() => {
    let mounted = true;

    const init = async () => {
      try {
        const session = await getSession();
        if (session?.user) {
          const profile = await fetchProfile(session.user.id);
          if (mounted && profile) setUserState(profile);
        }
      } catch {
        // no session — leave user as null
      } finally {
        if (mounted) setIsLoading(false);
      }

      // Listen for auth changes (login/logout in other tabs, token refresh)
      const { data: sub } = onAuthStateChange(async (authUser) => {
        if (!authUser) {
          setUserState(null);
          return;
        }
        const profile = await fetchProfile(authUser.id);
        if (mounted && profile) setUserState(profile);
      });

      return () => {
        mounted = false;
        sub?.subscription?.unsubscribe?.();
      };
    };

    init();
  }, []);

  const login = useCallback(
    async (credentials: LoginRequest): Promise<User> => {
      const data = await signIn(
        credentials.email,
        credentials.password
      );
      if (!data.user) {
        throw new Error("Login failed");
      }

      const profile = await fetchProfile(data.user.id);
      if (!profile) throw new Error("Profile not found");

      setUserState(profile);
      return profile;
    },
    []
  );

  const logout = useCallback(async () => {
    await signOut();
    setUserState(null);
    window.location.href = "/login";
  }, []);

  const refresh = useCallback(async () => {
    const { data, error } = await supabase.auth.refreshSession();
    if (error) throw error;
    if (data.session?.user) {
      const profile = await fetchProfile(data.session.user.id);
      if (profile) setUserState(profile);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: !!user,
        isLoading,
        login,
        logout,
        refresh,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return ctx;
}
