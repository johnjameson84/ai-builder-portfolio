"use client";

import React, { useState } from "react";
import { X } from "lucide-react";
import { BuilderProfile, slugifyHandle } from "@/types/build";
import { saveProfile } from "@/lib/data";

interface ProfileEditModalProps {
  profile: BuilderProfile;
  onClose: () => void;
  onSaved: (updated: BuilderProfile) => void;
}

export function ProfileEditModal({ profile, onClose, onSaved }: ProfileEditModalProps) {
  const [displayName, setDisplayName] = useState(profile.displayName);
  const [handle, setHandle] = useState(profile.handle);
  const [role, setRole] = useState(profile.role);
  const [location, setLocation] = useState(profile.location);
  const [availability, setAvailability] = useState(profile.availability);
  const [openToWork, setOpenToWork] = useState(profile.openToWork);
  const [bio, setBio] = useState(profile.bio);
  const [githubUrl, setGithubUrl] = useState(profile.githubUrl);
  const [linkedinUrl, setLinkedinUrl] = useState(profile.linkedinUrl);
  const [websiteUrl, setWebsiteUrl] = useState(profile.websiteUrl);
  const [isPublic, setIsPublic] = useState(profile.isPublic);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const updated = await saveProfile(
        profile.uid,
        {
          displayName,
          handle: slugifyHandle(handle, profile.handle),
          role,
          location,
          availability,
          openToWork,
          bio,
          githubUrl,
          linkedinUrl,
          websiteUrl,
          photoURL: profile.photoURL,
          isPublic,
        },
        {
          existingCreatedAt: profile.createdAt,
          previousHandle: profile.handle,
        }
      );
      onSaved(updated);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save profile.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="Edit builder profile"
    >
      <div className="bg-[var(--surface)] border border-[var(--border)] rounded-lg w-full max-w-xl max-h-[90vh] overflow-y-auto shadow-xl">
        <div className="px-5 py-4 border-b border-[var(--border)] flex items-center justify-between">
          <h2 className="text-sm font-semibold">Edit Builder Profile</h2>
          <button
            type="button"
            onClick={onClose}
            className="text-[var(--fg-muted)] hover:text-[var(--fg)] p-1"
            aria-label="Close modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 text-sm">
          {error && (
            <div
              role="alert"
              className="text-xs p-3 rounded-md border border-[var(--danger)] text-[var(--danger)] bg-[var(--bg)]"
            >
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Display Name</label>
              <input
                type="text"
                maxLength={80}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-md bg-[var(--bg)] border border-[var(--border)] focus:outline-none focus:border-[var(--fg)]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Portfolio Handle</label>
              <div className="flex items-center rounded-md bg-[var(--bg)] border border-[var(--border)] px-2.5">
                <span className="text-xs font-mono text-[var(--fg-faint)]">/u/</span>
                <input
                  type="text"
                  maxLength={40}
                  value={handle}
                  onChange={(e) => setHandle(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))}
                  className="w-full py-2 pl-1 text-xs font-mono bg-transparent focus:outline-none"
                />
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">Role / Headline</label>
              <input
                type="text"
                maxLength={120}
                value={role}
                onChange={(e) => setRole(e.target.value)}
                placeholder="e.g. Product Engineer · AI Workflows"
                className="w-full px-3 py-2 text-sm rounded-md bg-[var(--bg)] border border-[var(--border)] focus:outline-none focus:border-[var(--fg)]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Location</label>
              <input
                type="text"
                maxLength={80}
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g. Toronto · Remote"
                className="w-full px-3 py-2 text-sm rounded-md bg-[var(--bg)] border border-[var(--border)] focus:outline-none focus:border-[var(--fg)]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">Availability Note</label>
            <input
              type="text"
              maxLength={140}
              value={availability}
              onChange={(e) => setAvailability(e.target.value)}
              placeholder="e.g. Open to AI Product Engineer & Founding Engineer roles"
              className="w-full px-3 py-2 text-sm rounded-md bg-[var(--bg)] border border-[var(--border)] focus:outline-none focus:border-[var(--fg)]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">Bio</label>
            <textarea
              rows={3}
              maxLength={600}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Briefly describe how you work with AI tools, agents, and verification."
              className="w-full px-3 py-2 text-sm rounded-md bg-[var(--bg)] border border-[var(--border)] focus:outline-none focus:border-[var(--fg)]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-medium mb-1">GitHub URL</label>
              <input
                type="url"
                maxLength={200}
                value={githubUrl}
                onChange={(e) => setGithubUrl(e.target.value)}
                placeholder="https://github.com/..."
                className="w-full px-2.5 py-2 text-xs font-mono rounded-md bg-[var(--bg)] border border-[var(--border)]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">LinkedIn URL</label>
              <input
                type="url"
                maxLength={200}
                value={linkedinUrl}
                onChange={(e) => setLinkedinUrl(e.target.value)}
                placeholder="https://linkedin.com/in/..."
                className="w-full px-2.5 py-2 text-xs font-mono rounded-md bg-[var(--bg)] border border-[var(--border)]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Website URL</label>
              <input
                type="url"
                maxLength={200}
                value={websiteUrl}
                onChange={(e) => setWebsiteUrl(e.target.value)}
                placeholder="https://..."
                className="w-full px-2.5 py-2 text-xs font-mono rounded-md bg-[var(--bg)] border border-[var(--border)]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-5 pt-1 text-xs">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={openToWork}
                onChange={(e) => setOpenToWork(e.target.checked)}
                className="accent-[var(--primary)]"
              />
              <span>Show &ldquo;Open to roles&rdquo; indicator</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={isPublic}
                onChange={(e) => setIsPublic(e.target.checked)}
                className="accent-[var(--primary)]"
              />
              <span>Public shareable profile</span>
            </label>
          </div>

          <div className="pt-3 border-t border-[var(--border-subtle)] flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="text-xs px-3 py-2 rounded-md border border-[var(--border)] bg-[var(--bg)] hover:bg-[var(--surface-subtle)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="text-xs px-4 py-2 rounded-md bg-[var(--primary)] text-[var(--primary-fg)] font-medium hover:opacity-90 disabled:opacity-50"
            >
              {saving ? "Saving..." : "Save Profile"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
