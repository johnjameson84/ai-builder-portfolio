import type { Metadata } from "next";
import "./globals.css";
import { AuthProvider } from "@/components/AuthProvider";
import { Navbar } from "@/components/Navbar";
import { SITE_CONFIG } from "@/lib/siteConfig";

export const metadata: Metadata = {
  title: `${SITE_CONFIG.name} — ${SITE_CONFIG.tagline}`,
  description: SITE_CONFIG.description,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="min-h-screen antialiased bg-[var(--bg)] text-[var(--fg)] flex flex-col">
        <AuthProvider>
          <Navbar />
          <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
            {children}
          </main>
          <footer className="border-t border-[var(--border-subtle)] py-5 mt-12">
            <div className="max-w-5xl mx-auto px-4 sm:px-6 flex flex-wrap items-center justify-between gap-2 text-xs text-[var(--fg-faint)]">
              <span className="font-mono">
                {SITE_CONFIG.name} · {SITE_CONFIG.tagline}
              </span>
              <span>Document the stack, prompts, failures, and verification behind your AI work.</span>
            </div>
          </footer>
        </AuthProvider>
      </body>
    </html>
  );
}
