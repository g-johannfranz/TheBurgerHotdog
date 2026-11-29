import { createContext, useContext, useState } from "react";

const STORAGE_KEY = "tbh_frontend_session";

const DEMO_USERS = {
  employee: {
    id: "EMP-101",
    email: "employee@theburgerhotdog.com",
    password: "password123",
    full_name: "Alex Rivera",
    role: "employee",
    station: "Counter 1",
  },
  admin: {
    id: "ADM-001",
    email: "admin@theburgerhotdog.com",
    password: "admin123",
    full_name: "Jordan Santos",
    role: "admin",
    station: "Main Branch",
  },
};

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [session, setSession] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const validateCredentials = (role, identifier, password) => {
    const account = DEMO_USERS[role];
    const cleanInput = String(identifier || "").trim().toLowerCase();

    if (!account) {
      return { error: "Please choose Employee or Admin first." };
    }

    const validUser =
      cleanInput === account.email.toLowerCase() ||
      cleanInput === account.id.toLowerCase();

    if (!validUser || password !== account.password) {
      return { error: "Wrong ID, email, or password. Please try again." };
    }

    const { password: _ignored, ...safeProfile } = account;
    return { profile: safeProfile };
  };

  const signIn = async (role, identifier, password) => {
    const result = validateCredentials(role, identifier, password);
    if (result.error) return result;

    const nextSession = {
      signedInAt: new Date().toISOString(),
      profile: result.profile,
    };
    setSession(nextSession);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(nextSession));
    return { profile: result.profile };
  };

  const signOut = async () => {
    setSession(null);
    localStorage.removeItem(STORAGE_KEY);
  };

  return (
    <AuthContext.Provider
      value={{
        session,
        profile: session?.profile || null,
        loading: false,
        validateCredentials,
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