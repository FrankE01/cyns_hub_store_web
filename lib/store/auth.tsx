"use client";

import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useMemo,
  Suspense,
} from "react";
import { useRouter, usePathname } from "next/navigation";
import { isAdminLoginPath } from "../adminPaths";
import { AdminUser } from "../types";
import {
  adminApi,
  publicApi,
  clearAuthTokens,
  getAccessToken,
  getApiErrorMessage,
  getRefreshToken,
  setAuthTokens,
  subscribeToAuthFailure,
  type ApiSchemas,
} from "../api";

interface AuthContextType {
  user: AdminUser | null;
  token: string | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (
    email: string,
    password: string
  ) => Promise<{ success: boolean; error?: string }>;
  logout: () => void;
}

const LEGACY_JWT_STORAGE_KEY = "cyns_hub_admin_jwt";
const LEGACY_JWT_COOKIE_NAME = "cyns_hub_admin_token";

function mapUserResponse(apiUser: ApiSchemas["UserResponse"]): AdminUser {
  return {
    id: apiUser.id,
    email: apiUser.email,
    name: apiUser.full_name,
    role: apiUser.role,
  };
}

function clearLegacyStorage() {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(LEGACY_JWT_STORAGE_KEY);
    document.cookie = `${LEGACY_JWT_COOKIE_NAME}=; path=/; max-age=0`;
  } catch {
    // Ignore storage errors
  }
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AdminAuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<AdminUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Hydrate session on mount using stored tokens + GET /api/v1/auth/me
  useEffect(() => {
    let active = true;

    async function hydrateSession() {
      try {
        const storedAccess = getAccessToken();
        const storedRefresh = getRefreshToken();

        if (!storedAccess && !storedRefresh) {
          return;
        }

        const { data, response } = await adminApi.GET("/api/v1/auth/me");
        if (!active) return;

        if (response.ok && data) {
          setUser(mapUserResponse(data));
          setToken(getAccessToken());
        } else {
          clearAuthTokens();
          setUser(null);
          setToken(null);
        }
      } catch {
        if (!active) return;
        clearAuthTokens();
        setUser(null);
        setToken(null);
      } finally {
        if (active) setIsLoading(false);
      }
    }

    void hydrateSession();

    const unsubscribe = subscribeToAuthFailure(() => {
      if (!active) return;
      setUser(null);
      setToken(null);
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, []);

  const login = useCallback(
    async (
      email: string,
      password: string
    ): Promise<{ success: boolean; error?: string }> => {
      const cleanEmail = email.trim().toLowerCase();
      if (!cleanEmail || !cleanEmail.includes("@")) {
        return { success: false, error: "Please enter a valid email address." };
      }
      if (!password) {
        return { success: false, error: "Please enter your password." };
      }

      try {
        const {
          data: tokenData,
          error: loginError,
          response: loginResponse,
        } = await publicApi.POST("/api/v1/auth/login", {
          body: { email: cleanEmail, password },
        });

        if (!loginResponse.ok || !tokenData?.access_token) {
          return {
            success: false,
            error: getApiErrorMessage(
              loginError,
              "Invalid email or password."
            ),
          };
        }

        setAuthTokens(tokenData.access_token, tokenData.refresh_token);
        clearLegacyStorage();

        const {
          data: profileData,
          error: profileError,
          response: profileResponse,
        } = await adminApi.GET("/api/v1/auth/me");

        if (!profileResponse.ok || !profileData) {
          clearAuthTokens();
          return {
            success: false,
            error: getApiErrorMessage(
              profileError,
              "Signed in, but failed to load your admin profile."
            ),
          };
        }

        setToken(tokenData.access_token);
        setUser(mapUserResponse(profileData));
        return { success: true };
      } catch (err) {
        clearAuthTokens();
        return {
          success: false,
          error: getApiErrorMessage(
            err,
            "Unable to reach the authentication server. Please try again."
          ),
        };
      }
    },
    []
  );

  const logout = useCallback(() => {
    clearAuthTokens();
    clearLegacyStorage();
    setToken(null);
    setUser(null);
  }, []);

  const value = useMemo(
    () => ({
      user,
      token,
      isAuthenticated: !!user && !!token,
      isLoading,
      login,
      logout,
    }),
    [user, token, isLoading, login, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAdminAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAdminAuth must be used within an AdminAuthProvider");
  }
  return context;
}

/**
 * Route protection wrapper for admin pages
 */
function AdminRouteGuardInner({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading } = useAdminAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!isLoading && !isAuthenticated && !isAdminLoginPath(pathname)) {
      router.replace("/login");
    }
  }, [isLoading, isAuthenticated, pathname, router]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#FAF8F5] flex flex-col items-center justify-center space-y-4">
        <div className="w-8 h-8 border-2 border-stone-300 border-t-stone-900 rounded-full animate-spin" />
        <p className="text-xs uppercase tracking-[0.2em] font-medium text-stone-600">
          Loading Cyn&apos;s Hub Admin...
        </p>
      </div>
    );
  }

  if (!isAuthenticated && !isAdminLoginPath(pathname)) {
    return null;
  }

  return <>{children}</>;
}

export function AdminRouteGuard({ children }: { children: React.ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#FAF8F5] flex flex-col items-center justify-center space-y-4">
          <div className="w-8 h-8 border-2 border-stone-300 border-t-stone-900 rounded-full animate-spin" />
          <p className="text-xs uppercase tracking-[0.2em] font-medium text-stone-600">
            Loading Cyn&apos;s Hub Admin...
          </p>
        </div>
      }
    >
      <AdminRouteGuardInner>{children}</AdminRouteGuardInner>
    </Suspense>
  );
}
