# Phase 1: Project Foundation & Setup - Context

**Gathered:** 2025-01-25
**Status:** Ready for planning

<domain>
## Phase Boundary

Set up the development environment, monorepo structure, cross-platform scaffolding, and CI/CD pipeline. This is infrastructure that all future phases build on. Tech stack is locked (React Native + Expo, VexFlow, Node.js + PostgreSQL) — this phase implements the structure.

</domain>

<decisions>
## Implementation Decisions

### Monorepo Organization
- **Structure:** `apps/` + `packages/` with backend in same monorepo
- **Apps:** `apps/web/`, `apps/mobile/`, `apps/backend/`
- **Shared packages (5-6):** music-engine, types, ui, api-client, audio-bridge, utils
- **Package naming:** Flat names (music-engine, not @composer/engine)
- **Native audio modules:** Live inside `apps/mobile/` (ios/ and android/ folders with Swift/Kotlin code)
- **Tooling:** Turborepo for monorepo orchestration
- **Package manager:** pnpm

### Platform Priority
- **Primary development:** Web-first (Chrome browser)
- **Mobile testing:** Deferred to Phase 10 (Cross-Platform Deployment)
- **Browser target:** Chrome for development, verify others before release
- **Minimum OS versions:** iOS 16+, Android 12+ (recent only)

### Quality Standards
- **Testing philosophy:** Critical paths + fast unit/integration tests
- **UI testing:** Component-level with React Testing Library (no browser/emulator spin-up)
- **E2E testing:** Manual sanity check after each phase (not automated)
- **No TDD:** Tests come after implementation
- **Code style:** ESLint + Prettier (strict) — block merge on violations
- **CI gates:** All must pass before merge: tests, lint, type check, build
- **TypeScript:** Strict mode enabled

### Dev Environment
- **Local setup:** Docker for backend only (PostgreSQL), native install for React Native tooling
- **Database:** PostgreSQL in Docker (matches production)
- **Secrets:** .env files + .env.example template (gitignored)
- **IDE config:** Editor agnostic (EditorConfig only, no .vscode/)

### Claude's Discretion
- Specific folder structure within packages
- CI/CD provider choice (GitHub Actions recommended)
- Exact ESLint rule configuration
- Docker compose file structure

</decisions>

<specifics>
## Specific Ideas

- Native audio modules (AVAudioEngine for iOS, Oboe for Android) are critical for sound quality and debugging — not using JS-only audio libraries for mobile
- Shared TypeScript types between frontend and backend enable API contract safety
- Music engine logic reusable in backend for server-side HQ audio rendering

</specifics>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope

</deferred>

---

*Phase: 01-project-foundation-setup*
*Context gathered: 2025-01-25*
