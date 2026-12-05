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
                // Profile doesn't exist yet - create minimal user
                setUserState({
                  id: session.user.id,
                  email: session.user.email || "",
                  first_name: session.user.user_metadata?.first_name || "User",
                  last_name: session.user.user_metadata?.last_name || "",
                  role: undefined,
                  is_active: true,
                  email_verified: !!session.user.email_confirmed_at,
                  created_at: session.user.created_at || new Date().toISOString(),
                  updated_at: new Date().toISOString(),
                });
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
                setUserState({
                  id: authUser.id,
                  email: authUser.email || "",
                  first_name: authUser.user_metadata?.first_name || "User",
                  last_name: authUser.user_metadata?.last_name || "",
                  role: undefined,
                  is_active: true,
                  email_verified: !!authUser.email_confirmed_at,
                  created_at: authUser.created_at || new Date().toISOString(),
                  updated_at: new Date().toISOString(),
                });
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
          setAuthError(
            "Supabase not configured. Check environment variables."
          );
          setIsLoading(false);
          return;
        }

        const { data, error: signInError } = await supabase.auth.signInWithPassword({
          email: credentials.email,
          password: credentials.password,
        });

        if (signInError) {
          setAuthError(signInError.message);
          setIsLoading(false);
          return;
        }

        if (!data?.user) {
          setAuthError("Login failed - no user returned");
          setIsLoading(false);
          return;
        }

        // Try to fetch profile, but never block login
        let profile: User | null = null;
        try {
          profile = await fetchProfile(data.user.id);
        } catch (profileErr) {
          console.warn("Profile fetch failed:", profileErr);
        }

        if (profile) {
          // Check account status
          if (!profile.is_active || profile.status === "suspended") {
            setAuthError(
              `Account ${profile.status}. Please contact administration.`
            );
            setIsLoading(false);
            return;
          }
          if (profile.status === "terminated") {
            setAuthError(
              "Account terminated. Contact administration for more information."
            );
            setIsLoading(false);
            return;
          }
          setUserState(profile);
        } else {
          // Create minimal user object from auth data
          setUserState({
            id: data.user.id,
            email: data.user.email || credentials.email,
            first_name:
              data.user.user_metadata?.first_name || "User",
            last_name: data.user.user_metadata?.last_name || "",
            role: undefined,
            is_active: true,
            email_verified: !!data.user.email_confirmed_at,
            created_at: data.user.created_at || new Date().toISOString(),
            updated_at: new Date().toISOString(),
          });
        }
      } catch (err) {
        setAuthError(err instanceof Error ? err.message : "Login failed");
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
