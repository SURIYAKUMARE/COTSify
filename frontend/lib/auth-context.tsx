"use client";
import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { api } from "./api";

export interface AppUser {
  id: string;
  email: string;
  full_name?: string;
  avatar_url?: string;
  role?: string;
  provider: "local" | "guest";
}

interface AuthContextType {
  user: AppUser | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<{ error?: string }>;
  signUp: (email: string, password: string, fullName?: string) => Promise<{ error?: string }>;
  signInAsGuest: (name?: string) => Promise<{ error?: string }>;
  signInGuest: (email: string, password: string) => Promise<{ error?: string }>;
  signUpGuest: (email: string, password: string, fullName?: string) => Promise<{ error?: string }>;
  signOut: () => Promise<void>;
  updateProfile: (data: { full_name?: string; avatar_url?: string }) => Promise<{ error?: string }>;
}

const AuthContext = createContext<AuthContextType>({
  user: null,
  loading: true,
  signIn: async () => ({}),
  signUp: async () => ({}),
  signInAsGuest: async () => ({}),
  signInGuest: async () => ({}),
  signUpGuest: async () => ({}),
  signOut: async () => {},
  updateProfile: async () => ({}),
});

const TOKEN_KEY = "cotsify_token";
const USER_KEY = "cotsify_user";
const LOCAL_ACCOUNTS_KEY = "cotsify_local_accounts";

interface LocalAccount {
  id: string;
  email: string;
  password: string;
  full_name: string;
}

function getLocalAccounts(): LocalAccount[] {
  try {
    return JSON.parse(localStorage.getItem(LOCAL_ACCOUNTS_KEY) || "[]");
  } catch {
    return [];
  }
}

function saveLocalAccounts(accounts: LocalAccount[]) {
  try {
    localStorage.setItem(LOCAL_ACCOUNTS_KEY, JSON.stringify(accounts));
  } catch {}
}

function persistSession(u: AppUser, token?: string) {
  try {
    localStorage.setItem(USER_KEY, JSON.stringify(u));
    if (token) localStorage.setItem(TOKEN_KEY, token);
  } catch {}
}

function clearSessionStorage() {
  try {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    localStorage.removeItem("cotsify_guest_user");
    localStorage.removeItem("cotsify_supabase_user");
  } catch {}
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AppUser | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const hydrate = async () => {
      try {
        const cachedRaw = localStorage.getItem(USER_KEY) || localStorage.getItem("cotsify_guest_user");
        const token = localStorage.getItem(TOKEN_KEY);

        if (cachedRaw) {
          const parsed = JSON.parse(cachedRaw) as AppUser;
          setUser(parsed);
        }

        if (token) {
          try {
            const { data } = await api.get("/api/auth/me");
            const verified: AppUser = {
              id: data.id,
              email: data.email,
              full_name: data.full_name,
              avatar_url: data.avatar_url,
              role: data.role,
              provider: data.provider === "guest" ? "guest" : "local",
            };
            persistSession(verified);
            setUser(verified);
          } catch (err: unknown) {
            // Only clear session if server explicitly rejected token (401/404)
            const status = (err as { response?: { status?: number } })?.response?.status;
            if (status === 401 || status === 404) {
              clearSessionStorage();
              setUser(null);
            }
          }
        }
      } catch {
        setUser(null);
      } finally {
        setLoading(false);
      }
    };
    hydrate();
  }, []);

  const signUp = async (
    email: string,
    password: string,
    fullName?: string
  ): Promise<{ error?: string }> => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password) return { error: "Email and password are required." };
    if (password.length < 6) return { error: "Password must be at least 6 characters." };

    try {
      const { data } = await api.post("/api/auth/signup", {
        email: cleanEmail,
        password,
        full_name: fullName?.trim() || undefined,
      });
      const u: AppUser = {
        id: data.user_id,
        email: data.email,
        full_name: data.full_name || fullName || cleanEmail.split("@")[0],
        role: data.role || "user",
        provider: "local",
      };
      persistSession(u, data.access_token);
      setUser(u);
      return {};
    } catch (err: unknown) {
      const detail = (err as { response?: { data?: { detail?: string }; status?: number } })?.response;
      if (detail?.status && detail.status < 500) {
        return { error: detail.data?.detail || "Could not create account." };
      }
    }

    // Offline fallback when backend is unreachable
    const accounts = getLocalAccounts();
    if (accounts.some((a) => a.email === cleanEmail)) {
      return { error: "An account with this email already exists. Please sign in." };
    }
    const newAcc: LocalAccount = {
      id: crypto.randomUUID(),
      email: cleanEmail,
      password,
      full_name: fullName?.trim() || cleanEmail.split("@")[0],
    };
    saveLocalAccounts([...accounts, newAcc]);
    const u: AppUser = {
      id: newAcc.id,
      email: newAcc.email,
      full_name: newAcc.full_name,
      provider: "local",
    };
    persistSession(u);
    setUser(u);
    return {};
  };

  const signIn = async (email: string, password: string): Promise<{ error?: string }> => {
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !password) return { error: "Email and password are required." };

    try {
      const { data } = await api.post("/api/auth/signin", {
        email: cleanEmail,
        password,
      });
      const u: AppUser = {
        id: data.user_id,
        email: data.email,
        full_name: data.full_name || cleanEmail.split("@")[0],
        role: data.role || "user",
        provider: "local",
      };
      persistSession(u, data.access_token);
      setUser(u);
      return {};
    } catch (err: unknown) {
      const detail = (err as { response?: { data?: { detail?: string }; status?: number } })?.response;
      if (detail?.status === 401 || detail?.status === 422) {
        return { error: detail.data?.detail || "Invalid email or password." };
      }
    }

    // Offline fallback
    const accounts = getLocalAccounts();
    const matched = accounts.find((a) => a.email === cleanEmail && a.password === password);
    if (matched) {
      const u: AppUser = {
        id: matched.id,
        email: matched.email,
        full_name: matched.full_name,
        provider: "local",
      };
      persistSession(u);
      setUser(u);
      return {};
    }
    return { error: "Invalid email or password." };
  };

  const signInAsGuest = async (name = "Guest Builder"): Promise<{ error?: string }> => {
    try {
      const { data } = await api.post("/api/auth/guest", { full_name: name });
      const u: AppUser = {
        id: data.user_id,
        email: data.email,
        full_name: data.full_name || name,
        role: "guest",
        provider: "guest",
      };
      persistSession(u, data.access_token);
      setUser(u);
      return {};
    } catch {
      const u: AppUser = {
        id: crypto.randomUUID(),
        email: "guest@cotsify.local",
        full_name: name,
        role: "guest",
        provider: "guest",
      };
      persistSession(u);
      setUser(u);
      return {};
    }
  };

  const signOut = async (): Promise<void> => {
    clearSessionStorage();
    setUser(null);
  };

  const updateProfile = async (data: {
    full_name?: string;
    avatar_url?: string;
  }): Promise<{ error?: string }> => {
    if (!user) return { error: "Not signed in" };
    try {
      const token = localStorage.getItem(TOKEN_KEY);
      if (token) {
        const res = await api.patch("/api/auth/profile", data);
        const updated: AppUser = {
          ...user,
          full_name: res.data.full_name || data.full_name || user.full_name,
          avatar_url: res.data.avatar_url ?? data.avatar_url ?? user.avatar_url,
        };
        persistSession(updated);
        setUser(updated);
        return {};
      }
    } catch { /* fallback local update */ }

    const updated: AppUser = { ...user, ...data };
    persistSession(updated);
    setUser(updated);
    return {};
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        signIn,
        signUp,
        signInAsGuest,
        signInGuest: signIn,
        signUpGuest: signUp,
        signOut,
        updateProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
