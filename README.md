# AI Builder Portfolio & FluencyBench (Working Title: BuildSpec)

A portfolio and benchmark platform for demonstrating **AI fluency**—documenting the models, coding agents, vendors, prompts, failure post-mortems, verification, and multi-turn session reviews behind AI-assisted builds.

## Live App
- Custom URL: `https://buildspec-folio.cloud.run`
- Default Cloud Run URL: `https://buildspec-portfolio-988383021341.us-east1.run.app`

## Features
- **Frictionless publishing (no mandatory fields):** Publish public builds or private drafts with optional structured sections for *Problem & Goal*, *AI Stack & Vendor Rationale*, *Key Prompts & Rules*, *Where AI Failed & How It Was Fixed*, *Verification & Evals*, and *AI Session Review*, paired with a non-blocking `0/5–5/5` context signal badge.
- **FluencyBench v0.1 (`/benchmark` + per-build Section 06):** Chess-Game-Review-style evaluation of multi-turn prompt histories with an automatic **client-side secret scrubber** (redacts API keys, Bearer/JWT tokens, env secrets, and emails in-browser), 5 calibrated axes, anti-"Prompt Theater" penalties, instant local preview, and copyable LLM-judge prompt + JSON importer.
- **Shareable Builder Profiles (`/u/<handle>`):** Globally unique handle reservations (`/handles/{handle}`), customizable bio/links/availability, automatic build attribution sync, AI fluency spec strip, and one-click **Copy Recruiter Brief**.
- **Recruiter-focused Blueprints (`/build/<id>`):** **Recruiter Skim Mode**, tabbed copyable prompts/rules blocks, inline screenshot and YouTube/Loom/Vimeo demo video embeds, and **Copy Summary**.
- **Dynamic OpenGraph & Twitter Cards:** Server-rendered metadata and `1200×630` preview card images for `/u/<handle>` and `/build/<id>`.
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
