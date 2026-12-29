"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { onAuthStateChanged, signOut, User } from "firebase/auth";
import { auth, normalizeLocalhost, signInWithGoogle } from "@/lib/firebase";
import { claimHandle, fetchProfileByUid, saveProfile } from "@/lib/data";
import { BuilderProfile, slugifyHandle } from "@/types/build";

interface AuthContextValue {
  user: User | null;
  profile: BuilderProfile | null;
  loading: boolean;
  authError: string | null;
  fallbackUrl: string | null;
  theme: "light" | "dark";
  toggleTheme: () => void;
  signIn: () => Promise<User | null>;
  signOutUser: () => Promise<void>;
  refreshProfile: () => Promise<BuilderProfile | null>;
  setProfileState: (p: BuilderProfile) => void;
  clearAuthError: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<BuilderProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [authError, setAuthError] = useState<string | null>(null);
  const [fallbackUrl, setFallbackUrl] = useState<string | null>(null);
  const [theme, setTheme] = useState<"light" | "dark">("light");

  // Initialize theme from local preference or system media query
  useEffect(() => {
    normalizeLocalhost();
    const stored = typeof window !== "undefined" ? window.localStorage.getItem("theme") : null;
    const prefersDark =
      typeof window !== "undefined" &&
      window.matchMedia &&
      window.matchMedia("(prefers-color-scheme: dark)").matches;
    const initial: "light" | "dark" =
      stored === "dark" || stored === "light" ? stored : prefersDark ? "dark" : "light";
    setTheme(initial);
    document.documentElement.classList.toggle("dark", initial === "dark");
  }, []);

  const toggleTheme = useCallback(() => {
    setTheme((prev) => {
      const next = prev === "dark" ? "light" : "dark";
      document.documentElement.classList.toggle("dark", next === "dark");
      try {
        window.localStorage.setItem("theme", next);
      } catch {
        // Ignore storage restrictions
      }
      return next;
    });
  }, []);

  const ensureProfile = useCallback(async (u: User): Promise<BuilderProfile | null> => {
    try {
      const existing = await fetchProfileByUid(u.uid);
      if (existing) {
        // Silently backfill /handles/{handle} reservation for profiles created before unique handles
        try {
          await claimHandle(existing.handle, u.uid);
        } catch {
          // Ignore non-fatal reservation backfill errors
        }
        setProfile(existing);
        return existing;
      }
      const displayName = u.displayName || u.email?.split("@")[0] || "Builder";
      const baseHandle = slugifyHandle(
        u.displayName || u.email?.split("@")[0] || "",
        `builder-${u.uid.slice(0, 6).toLowerCase()}`
      );
      const created = await saveProfile(
        u.uid,
        {
          handle: baseHandle,
          displayName,
          role: "AI Builder",
          location: "",
          availability: "",
          openToWork: true,
          bio: "",
          githubUrl: "",
          linkedinUrl: "",
          websiteUrl: "",
          photoURL: u.photoURL || "",
          isPublic: true,
        },
        { autoFallbackHandle: true }
      );
      setProfile(created);
      return created;
    } catch (err) {
      console.error("Failed to load or initialize profile:", err);
      return null;
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (u) {
        await ensureProfile(u);
      } else {
        setProfile(null);
      }
      setLoading(false);
    });
    return () => unsub();
  }, [ensureProfile]);

  const signIn = useCallback(async (): Promise<User | null> => {
    setAuthError(null);
    setFallbackUrl(null);
    const res = await signInWithGoogle();
    if (res.user) {
      await ensureProfile(res.user);
      return res.user;
    }
    if (res.error) setAuthError(res.error);
    if (res.fallbackUrl) setFallbackUrl(res.fallbackUrl);
    return null;
  }, [ensureProfile]);

  const signOutUser = useCallback(async () => {
    await signOut(auth);
    setProfile(null);
    setAuthError(null);
    setFallbackUrl(null);
  }, []);

  const refreshProfile = useCallback(async () => {
    if (!auth.currentUser) return null;
    return ensureProfile(auth.currentUser);
  }, [ensureProfile]);

  const clearAuthError = useCallback(() => {
    setAuthError(null);
    setFallbackUrl(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        profile,
        loading,
        authError,
        fallbackUrl,
        theme,
        toggleTheme,
        signIn,
        signOutUser,
        refreshProfile,
        setProfileState: setProfile,
        clearAuthError,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider");
  return ctx;
}
