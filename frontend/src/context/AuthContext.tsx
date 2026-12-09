import {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
} from "react";
import { supabase, isSupabaseConfigured } from "@/lib/supabase";
import {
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
            "Supabase not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in environment variables."
          );
          if (mounted) setIsLoading(false);
          return;
        }

        try {
          const session = await getSession();
          if (session?.user) {
            try {
              const profile = await fetchProfile(session.user.id);
              if (mounted && profile) {
                // Check if account is active
                if (profile.is_active === false || profile.status === "suspended") {
                  setUserState(profile);
                  setAuthError(
                    `Account ${profile.status}. Please contact administration.`
                  );
                } else if (profile.status === "terminated") {
                  setUserState(profile);
                  setAuthError(
                    "Account terminated. Contact administration for more information."
                  );
                } else {
                  setUserState(profile);
                }
              } else if (mounted) {
                // A login without a profile cannot be authorised anywhere in the app.
                if (supabase) await supabase.auth.signOut();
                setUserState(null);
                setAuthError(
                  "Your account has no profile yet. Please contact the administration."
                );
              }
            } catch (err) {
              console.warn("Profile fetch failed:", err);
            }
          }
        } catch (err) {
          console.error("Session check failed:", err);
          setAuthError(err instanceof Error ? err.message : "Session check failed");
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
              if (mounted && profile) {
                if (profile.is_active === false || profile.status === "suspended") {
                  setUserState(profile);
                  setAuthError(
                    `Account ${profile.status}. Please contact administration.`
                  );
                } else if (profile.status === "terminated") {
                  setUserState(profile);
                  setAuthError(
                    "Account terminated. Contact administration for more information."
                  );
                } else {
                  setUserState(profile);
                }
              } else if (mounted) {
                setUserState(null);
                setAuthError(
                  "Your account has no profile yet. Please contact the administration."
                );
                // Never call an auth method synchronously from this callback:
                // Supabase holds its auth lock while notifying subscribers.
                window.setTimeout(() => {
                  void supabase?.auth.signOut();
                }, 0);
              }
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
      } catch (err) {
        console.error("Auth init failed:", err);
        setAuthError(err instanceof Error ? err.message : "Auth initialization failed");
        if (mounted) setIsLoading(false);
      }
    };

    init();
  }, []);

  const login = useCallback(
    async (credentials: LoginRequest): Promise<void> => {
      setAuthError(null);
      setIsLoading(true);

      try {
        if (!supabase || !isSupabaseConfigured) {
          throw new Error("Supabase not configured. Check environment variables.");
        }

        const { data, error: signInError } = await supabase.auth.signInWithPassword({
          email: credentials.email,
          password: credentials.password,
        });

        if (signInError) throw signInError;
        if (!data?.user) throw new Error("Login failed - no user returned");

        let profile: User | null = null;
        try {
          profile = await fetchProfile(data.user.id);
        } catch (profileErr) {
          console.warn("Profile fetch failed:", profileErr);
        }

        if (!profile) {
          await supabase.auth.signOut();
          setUserState(null);
          throw new Error(
            "Your account has no profile yet. Please contact the administration."
          );
        }

        if (!profile.is_active || profile.status === "suspended") {
          await supabase.auth.signOut();
          setUserState(null);
          throw new Error(
            `Account ${profile.status}. Please contact administration.`
          );
        }

        if (profile.status === "terminated") {
          await supabase.auth.signOut();
          setUserState(null);
          throw new Error(
            "Account terminated. Contact administration for more information."
          );
        }

        setUserState(profile);
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : typeof err === "object" && err !== null && "message" in err
              ? String((err as { message: unknown }).message)
              : "Login failed";
        setAuthError(message);
        throw new Error(message);
      } finally {
        setIsLoading(false);
      }
    },
    [supabase, isSupabaseConfigured]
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
      try {
        window.location.href = "/login";
      } catch {
        // ignore
      }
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
    isSupabaseReady: Boolean(supabase && isSupabaseConfigured),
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
