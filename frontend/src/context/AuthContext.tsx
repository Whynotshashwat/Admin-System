import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
} from "react";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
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
  isSupabaseReady: boolean;
  authError: string | null;
  login: (credentials: LoginRequest) => Promise<void>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUserState] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);

  // Restore session from Supabase on mount
  useEffect(() => {
    let mounted = true;

    const init = async () => {
      try {
        setIsLoading(true);
        setAuthError(null);

        if (!isSupabaseConfigured || !supabase) {
          setAuthError(
            "Supabase is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in Render environment variables."
          );
          if (mounted) setIsLoading(false);
          return;
        }

        const session = await getSession();
        if (session?.user) {
          try {
            const profile = await fetchProfile(session.user.id);
            if (mounted && profile) setUserState(profile);
          } catch (err) {
            console.warn("Profile fetch failed:", err);
            // Profile might not exist yet - that's OK, user is still authenticated
          }
        }
      } catch (err) {
        console.error("Auth init failed:", err);
        setAuthError(err instanceof Error ? err.message : "Auth initialization failed");
      } finally {
        if (mounted) setIsLoading(false);
      }

      // Listen for auth changes
      try {
        const { data: sub } = onAuthStateChange(async (authUser) => {
          if (!authUser) {
            setUserState(null);
            return;
          }
          try {
            const profile = await fetchProfile(authUser.id);
            if (mounted && profile) setUserState(profile);
          } catch (err) {
            console.warn("Profile fetch on auth change failed:", err);
          }
        });

        return () => {
          mounted = false;
          sub?.subscription?.unsubscribe?.();
        };
      } catch (err) {
        console.error("Auth state listener failed:", err);
        mounted = false;
      }
    };

    init();
  }, []);

  const login = useCallback(
    async (credentials: LoginRequest): Promise<void> => {
      setAuthError(null);
      setIsLoading(true);

      try {
        if (!supabase) {
          throw new Error(
            "Supabase is not configured. Check environment variables."
          );
        }

        const data = await signIn(credentials.email, credentials.password);
        if (!data.user) {
          throw new Error("Login failed - no user returned");
        }

        // Try to fetch profile, but don't block login if it fails
        try {
          const profile = await fetchProfile(data.user.id);
          if (profile) {
            setUserState(profile);
          } else {
            // Profile doesn't exist yet - create a minimal user object
            setUserState({
              id: data.user.id,
              email: data.user.email || credentials.email,
              first_name: data.user.user_metadata?.first_name || "User",
              last_name: data.user.user_metadata?.last_name || "",
              role: "student",
              is_active: true,
              email_verified: !!data.user.email_confirmed_at,
              created_at: data.user.created_at || new Date().toISOString(),
              updated_at: new Date().toISOString(),
            });
          }
        } catch (profileErr) {
          console.warn("Profile fetch after login failed:", profileErr);
          setUserState({
            id: data.user.id,
            email: data.user.email || credentials.email,
            first_name: data.user.user_metadata?.first_name || "User",
            last_name: data.user.user_metadata?.last_name || "",
            role: "student",
            is_active: true,
            email_verified: !!data.user.email_confirmed_at,
            created_at: data.user.created_at || new Date().toISOString(),
            updated_at: new Date().toISOString(),
          });
        }
      } catch (err) {
        const message = err instanceof Error ? err.message : "Login failed";
        setAuthError(message);
        throw err;
      } finally {
        setIsLoading(false);
      }
    },
    [supabase]
  );

  const logout = useCallback(async () => {
    setAuthError(null);
    try {
      if (supabase) {
        await signOut();
      }
    } catch (err) {
      console.error("Logout failed:", err);
    } finally {
      setUserState(null);
      window.location.href = "/login";
    }
  }, [supabase]);

  const refresh = useCallback(async () => {
    if (!supabase) return;
    try {
      const { data, error } = await supabase.auth.refreshSession();
      if (error) throw error;
      if (data.session?.user) {
        try {
          const profile = await fetchProfile(data.session.user.id);
          if (profile) setUserState(profile);
        } catch (err) {
          console.warn("Profile fetch after refresh failed:", err);
        }
      }
    } catch (err) {
      console.error("Token refresh failed:", err);
      setAuthError("Session expired. Please login again.");
      setUserState(null);
    }
  }, [supabase]);

  const value = {
    user,
    isAuthenticated: !!user,
    isLoading,
    isSupabaseReady: Boolean(supabase),
    authError,
    login,
    logout,
    refresh,
  };

  return (
    <AuthContext.Provider value={value}>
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
