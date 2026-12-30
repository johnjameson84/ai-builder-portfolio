"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Sun, Moon, Plus, LogOut, ExternalLink, X } from "lucide-react";
import { useAuth } from "./AuthProvider";
import { SITE_CONFIG } from "@/lib/siteConfig";

export function Navbar() {
  const pathname = usePathname();
  const {
    user,
    profile,
    loading,
    authError,
    fallbackUrl,
    theme,
    toggleTheme,
    signIn,
    signOutUser,
    clearAuthError,
  } = useAuth();

  const portfolioHref = profile ? `/u/${profile.handle}` : "/portfolio";
  const isExplore = pathname === "/";
  const isBenchmark = pathname === "/benchmark";
  const isPortfolio =
    pathname === "/portfolio" ||
    (profile ? pathname === `/u/${profile.handle}` : pathname.startsWith("/u/"));
  const isNew = pathname === "/new";

  return (
    <>
      <header className="sticky top-0 z-30 bg-[var(--bg)]/95 backdrop-blur border-b border-[var(--border)]">
        <div className="max-w-5xl mx-auto px-4 sm:px-6">
          <div className="flex items-center justify-between h-14 gap-3">
            {/* Brand */}
            <Link href="/" className="flex items-center gap-2.5 shrink-0 group">
              <span className="w-7 h-7 rounded-md bg-[var(--primary)] text-[var(--primary-fg)] font-mono font-bold text-xs flex items-center justify-center tracking-tight">
                {SITE_CONFIG.mark}
              </span>
              <span className="font-semibold text-sm tracking-tight text-[var(--fg)]">
                {SITE_CONFIG.name}
              </span>
            </Link>

            {/* Primary Navigation */}
            <nav
              className="flex items-center gap-1 sm:gap-5 overflow-x-auto whitespace-nowrap h-14 -mb-px"
              aria-label="Primary navigation"
            >
              <Link
                href="/"
                className={`h-14 inline-flex items-center px-2 sm:px-1 text-xs sm:text-sm border-b-2 transition-colors ${
                  isExplore
                    ? "border-[var(--primary)] text-[var(--fg)] font-semibold"
                    : "border-transparent text-[var(--fg-muted)] hover:text-[var(--fg)]"
                }`}
              >
                Explore
              </Link>
              <Link
                href="/benchmark"
                className={`h-14 inline-flex items-center px-2 sm:px-1 text-xs sm:text-sm border-b-2 transition-colors ${
                  isBenchmark
                    ? "border-[var(--primary)] text-[var(--fg)] font-semibold"
                    : "border-transparent text-[var(--fg-muted)] hover:text-[var(--fg)]"
                }`}
              >
                Benchmark
              </Link>
              <Link
                href={portfolioHref}
                className={`h-14 inline-flex items-center px-2 sm:px-1 text-xs sm:text-sm border-b-2 transition-colors ${
                  isPortfolio
                    ? "border-[var(--primary)] text-[var(--fg)] font-semibold"
                    : "border-transparent text-[var(--fg-muted)] hover:text-[var(--fg)]"
                }`}
              >
                My Portfolio
              </Link>
              <Link
                href="/new"
                className={`h-14 inline-flex items-center gap-1 px-2 sm:px-1 text-xs sm:text-sm border-b-2 transition-colors ${
                  isNew
                    ? "border-[var(--primary)] text-[var(--fg)] font-semibold"
                    : "border-transparent text-[var(--fg-muted)] hover:text-[var(--fg)]"
                }`}
              >
                <Plus className="w-3.5 h-3.5" />
                <span>New Build</span>
              </Link>
            </nav>

            {/* Right Controls */}
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={toggleTheme}
                aria-label="Toggle color theme"
                className="p-2 rounded-md border border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-subtle)] text-[var(--fg-muted)] hover:text-[var(--fg)] transition-colors"
              >
                {theme === "dark" ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              </button>

              {loading ? (
                <span className="text-xs font-mono text-[var(--fg-faint)] px-2">...</span>
              ) : user ? (
                <div className="flex items-center gap-2">
                  <Link
                    href={portfolioHref}
                    className="hidden sm:inline-flex items-center gap-2 text-xs px-2.5 py-1.5 rounded-md border border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-subtle)] transition-colors max-w-[160px]"
                    title="View your portfolio"
                  >
                    <span className="w-4 h-4 rounded-full bg-[var(--primary)] text-[var(--primary-fg)] font-mono text-[10px] flex items-center justify-center shrink-0">
                      {(profile?.displayName || user.displayName || "B").slice(0, 1).toUpperCase()}
                    </span>
                    <span className="truncate font-medium">
                      {profile?.displayName || user.displayName || "Account"}
                    </span>
                  </Link>
                  <button
                    type="button"
                    onClick={signOutUser}
                    title="Sign out"
                    aria-label="Sign out"
                    className="p-2 rounded-md border border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-subtle)] text-[var(--fg-muted)] hover:text-[var(--fg)] transition-colors"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => void signIn()}
                  className="text-xs px-3 py-1.5 rounded-md bg-[var(--primary)] text-[var(--primary-fg)] font-medium hover:opacity-90 transition-opacity"
                >
                  Sign in with Google
                </button>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Auth error / embedded preview fallback banner */}
      {(authError || fallbackUrl) && (
        <div
          role="alert"
          className="bg-[var(--surface)] border-b border-[var(--border)] px-4 py-2.5 text-xs"
        >
          <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 text-[var(--fg)]">
              <span className="font-medium text-[var(--warning)]">Sign-in notice:</span>
              <span className="text-[var(--fg-muted)]">
                {authError || "Popup sign-in was blocked in this embedded frame."}
              </span>
              {fallbackUrl && (
                <a
                  href={fallbackUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-medium underline text-[var(--accent)]"
                >
                  Open in Browser to Sign In
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
            <button
              type="button"
              onClick={clearAuthError}
              aria-label="Dismiss sign-in notice"
              className="text-[var(--fg-muted)] hover:text-[var(--fg)] p-1"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </>
  );
}
