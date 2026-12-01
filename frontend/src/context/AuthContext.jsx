/* eslint-disable react-refresh/only-export-components */
import { createContext, useContext, useEffect, useState } from "react";
import {
    apiRequest,
    persistAuthSession,
    readAuthSession,
    removeAuthSession,
} from "../lib/api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
    const [session, setSession] = useState(() => readAuthSession());
    const [loading, setLoading] = useState(Boolean(readAuthSession()));

    useEffect(() => {
        const handleSessionUpdate = (event) => setSession(event.detail);
        window.addEventListener("tbh-auth-session", handleSessionUpdate);

        const saved = readAuthSession();
        if (!saved?.accessToken) {
            return () =>
                window.removeEventListener(
                    "tbh-auth-session",
                    handleSessionUpdate,
                );
        }

        let cancelled = false;
        const verifySession = async () => {
            try {
                const result = await apiRequest("/auth/me", {
                    token: saved.accessToken,
                    retry: false,
                });
                if (!cancelled) {
                    const nextSession = { ...saved, profile: result.profile };
                    persistAuthSession(nextSession);
                    setSession(nextSession);
                }
            } catch {
                try {
                    const result = await apiRequest("/auth/refresh", {
                        method: "POST",
                        body: { refreshToken: saved.refreshToken },
                        retry: false,
                    });
                    if (!cancelled) {
                        const nextSession = {
                            accessToken: result.accessToken,
                            refreshToken: result.refreshToken,
                            expiresAt: result.expiresAt,
                            profile: result.profile,
                        };
                        persistAuthSession(nextSession);
                        setSession(nextSession);
                    }
                } catch (error) {
                    console.error("Could not restore the sign-in session:", error.message);
                    if (!cancelled) {
                        removeAuthSession();
                        setSession(null);
                    }
                }
            } finally {
                if (!cancelled) setLoading(false);
            }
        };
        verifySession();

        return () => {
            cancelled = true;
            window.removeEventListener(
                "tbh-auth-session",
                handleSessionUpdate,
            );
        };
    }, []);

    const signIn = async (role, identifier, password) => {
        const result = await apiRequest("/auth/login", {
            method: "POST",
            body: { role, identifier, password },
            retry: false,
        });
        const nextSession = {
            accessToken: result.accessToken,
            refreshToken: result.refreshToken,
            expiresAt: result.expiresAt,
            profile: result.profile,
        };
        persistAuthSession(nextSession);
        setSession(nextSession);
        return { profile: result.profile };
    };

    const signOut = async () => {
        const accessToken = session?.accessToken;
        try {
            if (accessToken) {
                await apiRequest("/auth/logout", {
                    method: "POST",
                    token: accessToken,
                    retry: false,
                });
            }
        } finally {
            removeAuthSession();
            setSession(null);
        }
    };

    return (
        <AuthContext.Provider
            value={{
                session,
                profile: session?.profile || null,
                loading,
                signIn,
                signOut,
            }}
        >
            {children}
        </AuthContext.Provider>
    );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return context;
}