# AI Builder Portfolio (Working Title: BuildSpec)

A portfolio platform for demonstrating **AI fluency**—documenting the models, coding agents, vendors, prompts, failure post-mortems, and verification behind AI-assisted builds.

## Features
- **Frictionless publishing (no mandatory fields):** Publish public builds or private drafts with optional structured sections for *Problem & Goal*, *AI Stack & Vendor Rationale*, *Key Prompts & Rules*, *Where AI Failed & How It Was Fixed*, and *Verification & Evals*, paired with a non-blocking `0/5–5/5` context signal badge.
- **Shareable Builder Profiles (`/u/<handle>`):** Globally unique handle reservations (`/handles/{handle}`), customizable bio/links/availability, AI fluency spec strip, and one-click **Copy Recruiter Brief**.
- **Recruiter-focused Blueprints (`/build/<id>`):** **Recruiter Skim Mode**, tabbed copyable prompts/rules blocks, inline screenshot and YouTube/Loom/Vimeo demo video embeds, and **Copy Summary**.
- **Dynamic OpenGraph & Twitter Cards:** Server-rendered metadata and `1200x630` preview card images for `/u/<handle>` and `/build/<id>`.
- **Explore Directory (`/`):** Search and filter public builds by model, tool/agent, stage, and automated evals.

## Tech Stack
- **Frontend & SSR:** Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS
- **Auth & Data:** Firebase Auth (Google Sign-In) + Cloud Firestore Enterprise (`firestore.rules` audited 5/5)
- **Hosting:** Google Cloud Run (`node server.js`)

## Branding
Update the placeholder brand name (`BuildSpec`) in a single file: `src/lib/siteConfig.ts`.

## Local Development
```bash
bun install
bun run dev
```

## Production Build & Start
```bash
bun run build
npm start
```
