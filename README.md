# Literacy

**An interactive AI literacy and prompt engineering sandbox** for learning how to write clearer instructions, evaluate prompts, and design inspectable AI workflows through practical exercises.

## What it does

- **40 guided lessons** across five learning tracks, with practice feedback, completion history, and first-completion XP.
- **24 challenge scenarios** for open-ended practice and reflection.
- **Prompt canvas** for experimenting with system instructions, user prompts, context, output formats, and side-by-side drafts.
- **Prompt critique** with five transparent, wording-based signals and a suggested next draft.
- **Sequence designer** with six templates, movable stages, deterministic sample execution, visible intermediate values, JSON import/export, and locally saved sequences.
- **Personal library** for prompts, learning history, preferences, and progress. Export and import a portable JSON backup from Settings.
- **Reference guide** covering practical prompting concepts, plus mastery and skill-exposure views.

## Stack

- Next.js 16 App Router, React 19, TypeScript, and Tailwind CSS 4
- Lucide icons
- Browser-local persistence with Zod validation for imported and stored data
- Optional live model calls through Vercel AI Gateway; no provider key is exposed to the browser
- Node.js 22.6+ and pnpm 12+

Simulation mode is deterministic and makes no model request. Live mode sends the system instruction, user prompt, context, and selected output format to Vercel AI Gateway from a server-side route using `openai/gpt-4.1-mini`; gateway usage may incur charges. Vercel previews and deployments use platform authentication. For local live-mode development, link the project and run it through `vercel dev`. Live responses are labeled separately from simulations. The route validates input, bounds request size and output tokens, and applies an in-memory per-address request limit. Evaluations remain visible heuristics for practice, not an objective measure of prompt quality. No user-written code or external workflow actions are executed.

## Run locally

```bash
pnpm install
pnpm dev
```

Open the local URL printed by Next.js. Simulation mode needs no environment variables. `.env.example` records that no secrets belong in the repository; Vercel supplies Gateway authentication in previews and deployments. Use the linked project with `vercel dev` when you need authenticated live-mode requests locally.

## Checks

```bash
pnpm typecheck
pnpm test
pnpm build
```

`pnpm test` uses Node's built-in test runner and exercises the assessment rubric, lesson checks, XP and streak deduplication, workflow validation, intermediate simulation output, and approval safety behavior.

## Project map

- `app/page.tsx` — app entry route
- `app/layout.tsx` — document metadata and root layout
- `app/globals.css` — design tokens, component styling, responsive layouts, and reduced-motion rules
- `components/literacy-app.tsx` — application shell, navigation, practice views, browser persistence, and interaction state
- `components/ui/` — shared primitives
- `lib/content.ts` — lesson, challenge, reference, and starter-template content
- `lib/evaluation.ts` — reusable assessment, progress, workflow validation, and deterministic execution logic
- `tests/evaluation.test.js` — automated evaluator and simulation tests

## Extending the curriculum

1. Add or update content in `lib/content.ts`.
2. Keep lesson IDs stable: completed lesson IDs are saved in browser data.
3. Keep lesson and challenge criteria observable; feedback should explain which signal was met rather than presenting a hidden model score.
4. Add a test in `tests/evaluation.test.js` for new reusable assessment or workflow behavior.
5. Keep integrations server-side and explicitly distinguish real model output from the existing fixed examples.

## Persistence and privacy

Practice data, saved prompts and sequences, preferences, and progress are stored in this browser's `localStorage` and validated with Zod. They stay on this device and are not synced between browsers. In Simulation mode, prompt text stays local; in Live mode, the system instruction, user prompt, context, and output format are transmitted to Vercel AI Gateway for generation. Use the Settings export action before clearing browser data or moving devices. Import validates the full data shape and replaces local learning data only after confirmation.

## Deployment

The repository is a standard Next.js application and can be deployed as a Vercel project. Connect the GitHub repository to Vercel and use the default Next.js build settings. Set the deployment root to the repository root. No database or environment variables are required for the included experience.
