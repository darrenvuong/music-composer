---
phase: 01-project-foundation-setup
plan: 01
type: execute
wave: 1
depends_on: []
files_modified:
  - package.json
  - pnpm-workspace.yaml
  - .npmrc
  - turbo.json
  - tsconfig.base.json
  - .editorconfig
  - .eslintrc.js
  - .prettierrc
  - .gitignore
  - apps/mobile/package.json
  - apps/mobile/tsconfig.json
  - apps/mobile/metro.config.js
  - apps/mobile/app.json
  - apps/mobile/App.tsx
  - apps/mobile/babel.config.js
  - apps/backend/package.json
  - apps/backend/tsconfig.json
  - apps/backend/src/index.ts
  - packages/types/package.json
  - packages/types/tsconfig.json
  - packages/types/src/index.ts
  - packages/ui/package.json
  - packages/ui/tsconfig.json
  - packages/ui/src/index.ts
  - packages/ui/src/Button.tsx
  - packages/utils/package.json
  - packages/utils/tsconfig.json
  - packages/utils/src/index.ts
  - packages/music-engine/package.json
  - packages/music-engine/tsconfig.json
  - packages/music-engine/src/index.ts
  - packages/api-client/package.json
  - packages/api-client/tsconfig.json
  - packages/api-client/src/index.ts
  - packages/audio-bridge/package.json
  - packages/audio-bridge/tsconfig.json
  - packages/audio-bridge/src/index.ts
  - docker-compose.yml
  - .env.example
  - .github/workflows/ci.yml
  - apps/mobile/jest.config.js
  - apps/mobile/__tests__/App.test.tsx
autonomous: true
user_setup: []

must_haves:
  truths:
    - "pnpm install succeeds at repository root"
    - "turbo build completes without errors"
    - "turbo lint passes on all packages"
    - "turbo type-check passes on all packages"
    - "Expo dev server starts and serves web app"
    - "Backend server starts and responds to health check"
    - "PostgreSQL database starts via Docker and accepts connections"
    - "CI workflow runs all checks (lint, type-check, test, build)"
  artifacts:
    - path: "package.json"
      provides: "Root package.json with workspaces and turbo scripts"
      contains: "turbo"
    - path: "pnpm-workspace.yaml"
      provides: "pnpm workspace configuration"
      contains: "apps/*"
    - path: "turbo.json"
      provides: "Turborepo pipeline configuration"
      contains: "pipeline"
    - path: "apps/mobile/package.json"
      provides: "Expo mobile app configuration"
      contains: "expo"
    - path: "apps/backend/src/index.ts"
      provides: "Backend entry point with health endpoint"
      contains: "/health"
    - path: "packages/types/src/index.ts"
      provides: "Shared TypeScript types"
    - path: ".github/workflows/ci.yml"
      provides: "GitHub Actions CI workflow"
      contains: "turbo"
  key_links:
    - from: "apps/mobile/package.json"
      to: "packages/types"
      via: "workspace:* dependency"
      pattern: '"types": "workspace:\\*"'
    - from: "apps/backend/package.json"
      to: "packages/types"
      via: "workspace:* dependency"
      pattern: '"types": "workspace:\\*"'
    - from: "turbo.json"
      to: "package.json scripts"
      via: "pipeline tasks"
      pattern: "build.*dependsOn"
---

<objective>
Set up a complete pnpm + Turborepo monorepo with Expo mobile app (supporting web), Node.js backend skeleton, and six shared packages. Configure TypeScript strict mode, ESLint + Prettier, Docker for PostgreSQL, and GitHub Actions CI/CD.

Purpose: Establish the development infrastructure that all subsequent phases build upon. A well-structured monorepo enables code sharing across web, mobile, and backend while maintaining fast builds through Turborepo caching.

Output: Fully functional monorepo where `pnpm install && turbo build` succeeds, Expo dev server runs on web, backend responds to health checks, and CI pipeline validates all code.
</objective>

<context>
@.planning/PROJECT.md
@.planning/ROADMAP.md
@.planning/phases/01-project-foundation-setup/01-CONTEXT.md
@.planning/phases/01-project-foundation-setup/01-RESEARCH.md
</context>

<tasks>

<task type="auto">
  <name>Task 1: Initialize monorepo root with pnpm, Turborepo, and TypeScript</name>
  <files>
    - package.json
    - pnpm-workspace.yaml
    - .npmrc
    - turbo.json
    - tsconfig.base.json
    - .gitignore
  </files>
  <action>
    Create the monorepo root configuration:

    1. **package.json** - Root package with:
       - `"name": "music-composer"`
       - `"private": true`
       - Scripts: dev, build, test, lint, type-check, format (all using turbo except format)
       - devDependencies: turbo (latest), typescript (^5.0.0), prettier (latest)

    2. **pnpm-workspace.yaml** - Define workspaces:
       ```yaml
       packages:
         - 'apps/*'
         - 'packages/*'
       ```

    3. **.npmrc** - Required for React Native compatibility:
       ```
       node-linker=hoisted
       ```

    4. **turbo.json** - Pipeline configuration:
       - build: dependsOn ["^build"], outputs ["dist/**", ".expo/**"]
       - test: dependsOn ["build"], outputs ["coverage/**"]
       - lint: no dependencies
       - type-check: no dependencies
       - dev: cache false, persistent true

    5. **tsconfig.base.json** - Base TypeScript config with strict mode:
       - strict: true
       - esModuleInterop: true
       - skipLibCheck: true
       - moduleResolution: "bundler"
       - isolatedModules: true
       - noEmit: true
       - jsx: "react-native"

    6. **.gitignore** - Add entries for:
       - node_modules/
       - .turbo/
       - .expo/
       - dist/
       - coverage/
       - .env (NOT .env.example)
       - *.log

    Do NOT run pnpm install yet - packages need to be created first.
  </action>
  <verify>
    - All 6 files exist with correct content
    - `cat package.json | grep turbo` shows turbo in devDependencies
    - `cat tsconfig.base.json | grep '"strict": true'` confirms strict mode
  </verify>
  <done>Root monorepo configuration files created with proper pnpm workspaces, Turborepo pipeline, and TypeScript strict mode base config</done>
</task>

<task type="auto">
  <name>Task 2: Create Expo mobile app with web support</name>
  <files>
    - apps/mobile/package.json
    - apps/mobile/tsconfig.json
    - apps/mobile/metro.config.js
    - apps/mobile/app.json
    - apps/mobile/App.tsx
    - apps/mobile/babel.config.js
    - apps/mobile/jest.config.js
    - apps/mobile/__tests__/App.test.tsx
  </files>
  <action>
    Create the Expo app structure manually (not using create-expo-app to maintain control):

    1. **apps/mobile/package.json**:
       - name: "mobile"
       - version: "1.0.0"
       - main: "expo-router/entry" (or "App.tsx" for simple start)
       - Scripts: start, dev, web, ios, android, test, lint, type-check, build
       - Dependencies: expo (~52.0.0), react, react-native, react-dom, react-native-web, @expo/metro-runtime
       - devDependencies: @babel/core, @types/react, typescript, jest-expo, @testing-library/react-native, @testing-library/jest-native, eslint-config-expo
       - Add workspace dependencies: `"types": "workspace:*"`, `"ui": "workspace:*"`, `"utils": "workspace:*"`

    2. **apps/mobile/tsconfig.json** - Extends base:
       ```json
       {
         "extends": "../../tsconfig.base.json",
         "compilerOptions": {
           "jsx": "react-native"
         },
         "include": ["**/*.ts", "**/*.tsx", ".expo/types/**/*.ts", "expo-env.d.ts"]
       }
       ```

    3. **apps/mobile/metro.config.js** - Minimal config (SDK 52 auto-detects monorepo):
       ```javascript
       const { getDefaultConfig } = require('expo/metro-config');
       const config = getDefaultConfig(__dirname);
       module.exports = config;
       ```

    4. **apps/mobile/app.json** - Expo config:
       - name: "Music Composer"
       - slug: "music-composer"
       - version: "1.0.0"
       - platforms: ["ios", "android", "web"]
       - ios.bundleIdentifier: "com.musiccomposer.app"
       - android.package: "com.musiccomposer.app"
       - web.bundler: "metro"

    5. **apps/mobile/App.tsx** - Simple starter component:
       ```tsx
       import { StatusBar } from 'expo-status-bar';
       import { StyleSheet, Text, View } from 'react-native';

       export default function App() {
         return (
           <View style={styles.container}>
             <Text>Music Composer</Text>
             <StatusBar style="auto" />
           </View>
         );
       }

       const styles = StyleSheet.create({
         container: {
           flex: 1,
           backgroundColor: '#fff',
           alignItems: 'center',
           justifyContent: 'center',
         },
       });
       ```

    6. **apps/mobile/babel.config.js**:
       ```javascript
       module.exports = function(api) {
         api.cache(true);
         return {
           presets: ['babel-preset-expo'],
         };
       };
       ```

    7. **apps/mobile/jest.config.js** - Jest with jest-expo preset:
       ```javascript
       module.exports = {
         preset: 'jest-expo',
         transformIgnorePatterns: [
           'node_modules/(?!((jest-)?react-native|@react-native(-community)?)|expo(nent)?|@expo(nent)?/.*|@expo-google-fonts/.*|react-navigation|@react-navigation/.*|@unimodules/.*|unimodules|sentry-expo|native-base|react-native-svg)',
         ],
         setupFilesAfterEnv: ['@testing-library/jest-native/extend-expect'],
       };
       ```

    8. **apps/mobile/__tests__/App.test.tsx** - Basic smoke test:
       ```tsx
       import { render, screen } from '@testing-library/react-native';
       import App from '../App';

       describe('App', () => {
         it('renders Music Composer text', () => {
           render(<App />);
           expect(screen.getByText('Music Composer')).toBeOnTheScreen();
         });
       });
       ```
  </action>
  <verify>
    - `ls apps/mobile/` shows all expected files
    - `cat apps/mobile/package.json | grep expo` shows expo dependency
    - `cat apps/mobile/package.json | grep '"types": "workspace'` confirms workspace reference
  </verify>
  <done>Expo mobile app created with web support, TypeScript, Jest testing setup, and workspace package references</done>
</task>

<task type="auto">
  <name>Task 3: Create backend skeleton with health endpoint</name>
  <files>
    - apps/backend/package.json
    - apps/backend/tsconfig.json
    - apps/backend/src/index.ts
  </files>
  <action>
    Create minimal Node.js backend:

    1. **apps/backend/package.json**:
       - name: "backend"
       - version: "1.0.0"
       - main: "dist/index.js"
       - Scripts: dev (ts-node-dev or tsx watch), build (tsc), start (node dist/index.js), lint, type-check
       - Dependencies: express, cors, dotenv
       - devDependencies: @types/express, @types/cors, @types/node, typescript, tsx (for dev server)
       - Add workspace dependencies: `"types": "workspace:*"`, `"music-engine": "workspace:*"`

    2. **apps/backend/tsconfig.json**:
       ```json
       {
         "extends": "../../tsconfig.base.json",
         "compilerOptions": {
           "module": "NodeNext",
           "moduleResolution": "NodeNext",
           "outDir": "./dist",
           "rootDir": "./src",
           "noEmit": false
         },
         "include": ["src/**/*"]
       }
       ```

    3. **apps/backend/src/index.ts** - Express server with health endpoint:
       ```typescript
       import express from 'express';
       import cors from 'cors';

       const app = express();
       const PORT = process.env.PORT || 3000;

       app.use(cors());
       app.use(express.json());

       app.get('/health', (req, res) => {
         res.json({ status: 'ok', timestamp: new Date().toISOString() });
       });

       app.listen(PORT, () => {
         console.log(`Backend server running on port ${PORT}`);
       });
       ```
  </action>
  <verify>
    - `ls apps/backend/src/` shows index.ts
    - `cat apps/backend/src/index.ts | grep "/health"` confirms health endpoint exists
    - `cat apps/backend/package.json | grep '"types": "workspace'` confirms workspace reference
  </verify>
  <done>Backend skeleton created with Express server, health endpoint, and workspace package references</done>
</task>

<task type="auto">
  <name>Task 4: Create shared packages (types, ui, utils, music-engine, api-client, audio-bridge)</name>
  <files>
    - packages/types/package.json
    - packages/types/tsconfig.json
    - packages/types/src/index.ts
    - packages/ui/package.json
    - packages/ui/tsconfig.json
    - packages/ui/src/index.ts
    - packages/ui/src/Button.tsx
    - packages/utils/package.json
    - packages/utils/tsconfig.json
    - packages/utils/src/index.ts
    - packages/music-engine/package.json
    - packages/music-engine/tsconfig.json
    - packages/music-engine/src/index.ts
    - packages/api-client/package.json
    - packages/api-client/tsconfig.json
    - packages/api-client/src/index.ts
    - packages/audio-bridge/package.json
    - packages/audio-bridge/tsconfig.json
    - packages/audio-bridge/src/index.ts
  </files>
  <action>
    Create all 6 shared packages with consistent structure. Each package follows this pattern:

    **package.json template:**
    ```json
    {
      "name": "{package-name}",
      "version": "0.0.0",
      "main": "./src/index.ts",
      "types": "./src/index.ts",
      "scripts": {
        "lint": "eslint src/",
        "type-check": "tsc --noEmit"
      },
      "devDependencies": {
        "typescript": "^5.0.0"
      }
    }
    ```

    **tsconfig.json template:**
    ```json
    {
      "extends": "../../tsconfig.base.json",
      "compilerOptions": {
        "composite": true,
        "declaration": true,
        "declarationMap": true,
        "outDir": "./dist"
      },
      "include": ["src/**/*"]
    }
    ```

    **Package-specific content:**

    1. **packages/types/src/index.ts** - Core type definitions:
       ```typescript
       // Placeholder types - will be expanded in Phase 2
       export interface Note {
         pitch: string;
         duration: number;
       }

       export interface User {
         id: string;
         email: string;
       }

       export interface ApiResponse<T> {
         data: T;
         error?: string;
       }
       ```

    2. **packages/ui/package.json** - Add React dependencies:
       - dependencies: react, react-native
       - Add: `"types": "workspace:*"`

    3. **packages/ui/src/index.ts** - Export components:
       ```typescript
       export { Button } from './Button';
       ```

    4. **packages/ui/src/Button.tsx** - Shared button component:
       ```tsx
       import { Pressable, Text, StyleSheet } from 'react-native';

       interface ButtonProps {
         title: string;
         onPress: () => void;
       }

       export function Button({ title, onPress }: ButtonProps) {
         return (
           <Pressable style={styles.button} onPress={onPress}>
             <Text style={styles.text}>{title}</Text>
           </Pressable>
         );
       }

       const styles = StyleSheet.create({
         button: {
           backgroundColor: '#007AFF',
           paddingHorizontal: 20,
           paddingVertical: 12,
           borderRadius: 8,
         },
         text: {
           color: '#fff',
           fontSize: 16,
           fontWeight: '600',
         },
       });
       ```

    5. **packages/utils/src/index.ts** - Utility functions:
       ```typescript
       export function formatDate(date: Date): string {
         return date.toISOString().split('T')[0];
       }

       export function generateId(): string {
         return Math.random().toString(36).substring(2, 15);
       }
       ```

    6. **packages/music-engine/package.json** - Add types dependency:
       - Add: `"types": "workspace:*"`
       - Note: VexFlow will be added in Phase 3

    7. **packages/music-engine/src/index.ts** - Music engine placeholder:
       ```typescript
       import type { Note } from 'types';

       export function createNote(pitch: string, duration: number): Note {
         return { pitch, duration };
       }

       // Placeholder - will be expanded in Phase 2 (Music Data Model)
       export const VERSION = '0.0.1';
       ```

    8. **packages/api-client/package.json** - Add types dependency:
       - Add: `"types": "workspace:*"`

    9. **packages/api-client/src/index.ts** - API client placeholder:
       ```typescript
       import type { ApiResponse } from 'types';

       const API_BASE = process.env.EXPO_PUBLIC_API_URL || 'http://localhost:3000';

       export async function fetchHealth(): Promise<ApiResponse<{ status: string }>> {
         const response = await fetch(`${API_BASE}/health`);
         const data = await response.json();
         return { data };
       }
       ```

    10. **packages/audio-bridge/src/index.ts** - Audio bridge placeholder:
        ```typescript
        // Audio bridge - abstracts platform-specific audio implementations
        // Will be expanded in Phase 5 (Audio Playback Engine)

        export interface AudioPlayer {
          play(): Promise<void>;
          pause(): void;
          stop(): void;
        }

        export const AUDIO_BRIDGE_VERSION = '0.0.1';
        ```
  </action>
  <verify>
    - `ls packages/` shows: types, ui, utils, music-engine, api-client, audio-bridge
    - Each package has package.json, tsconfig.json, src/index.ts
    - `cat packages/music-engine/package.json | grep '"types": "workspace'` confirms dependency
  </verify>
  <done>All 6 shared packages created with proper workspace configuration and placeholder implementations</done>
</task>

<task type="auto">
  <name>Task 5: Configure ESLint, Prettier, and EditorConfig</name>
  <files>
    - .eslintrc.js
    - .prettierrc
    - .editorconfig
  </files>
  <action>
    Create code quality tooling configuration:

    1. **.eslintrc.js** - Legacy format for SDK 52 compatibility:
       ```javascript
       module.exports = {
         root: true,
         extends: ['expo', 'prettier'],
         plugins: ['prettier'],
         rules: {
           'prettier/prettier': 'error',
         },
         ignorePatterns: ['/dist/*', '/.expo/*', '/node_modules/*', '/coverage/*'],
       };
       ```

    2. **.prettierrc** - Prettier configuration:
       ```json
       {
         "semi": true,
         "trailingComma": "es5",
         "singleQuote": true,
         "printWidth": 100,
         "tabWidth": 2
       }
       ```

    3. **.editorconfig** - Editor-agnostic settings:
       ```ini
       root = true

       [*]
       charset = utf-8
       end_of_line = lf
       trim_trailing_whitespace = true
       insert_final_newline = true
       indent_style = space
       indent_size = 2

       [*.md]
       trim_trailing_whitespace = false
       ```

    Also add eslint-config-expo, eslint-plugin-prettier, eslint-config-prettier to root package.json devDependencies.
  </action>
  <verify>
    - `.eslintrc.js` exists and extends 'expo' and 'prettier'
    - `.prettierrc` exists with singleQuote: true
    - `.editorconfig` exists with indent_size = 2
  </verify>
  <done>ESLint (legacy format for SDK 52), Prettier, and EditorConfig configured for consistent code style</done>
</task>

<task type="auto">
  <name>Task 6: Set up Docker Compose for PostgreSQL and environment files</name>
  <files>
    - docker-compose.yml
    - .env.example
  </files>
  <action>
    Create Docker and environment configuration:

    1. **docker-compose.yml** - PostgreSQL 16 with volume persistence:
       ```yaml
       version: '3.8'

       services:
         postgres:
           image: postgres:16
           container_name: music-composer-db
           environment:
             POSTGRES_USER: postgres
             POSTGRES_PASSWORD: postgres
             POSTGRES_DB: composer
           ports:
             - '5432:5432'
           volumes:
             - postgres_data:/var/lib/postgresql/data
           healthcheck:
             test: ['CMD-SHELL', 'pg_isready -U postgres']
             interval: 10s
             timeout: 5s
             retries: 5

       volumes:
         postgres_data:
       ```

    2. **.env.example** - Environment variable template:
       ```bash
       # Public variables (client-side, safe to expose)
       EXPO_PUBLIC_API_URL=http://localhost:3000
       EXPO_PUBLIC_ENV=development

       # Private variables (backend only, never prefix with EXPO_PUBLIC_)
       PORT=3000
       DATABASE_URL=postgresql://postgres:postgres@localhost:5432/composer
       JWT_SECRET=your-secret-key-change-in-production
       ```

    Ensure .env is in .gitignore (added in Task 1).
  </action>
  <verify>
    - `docker-compose.yml` exists with postgres:16 image
    - `.env.example` exists with DATABASE_URL template
    - `grep "^.env$" .gitignore` confirms .env is gitignored
  </verify>
  <done>Docker Compose configured for PostgreSQL and .env.example template created</done>
</task>

<task type="auto">
  <name>Task 7: Create GitHub Actions CI workflow</name>
  <files>
    - .github/workflows/ci.yml
  </files>
  <action>
    Create CI/CD pipeline:

    1. **.github/workflows/ci.yml** - GitHub Actions workflow:
       ```yaml
       name: CI

       on:
         push:
           branches: ['main']
         pull_request:
           branches: ['main']

       jobs:
         build:
           runs-on: ubuntu-latest
           timeout-minutes: 15

           steps:
             - name: Check out code
               uses: actions/checkout@v4
               with:
                 fetch-depth: 2

             - name: Setup pnpm
               uses: pnpm/action-setup@v3
               with:
                 version: 8

             - name: Setup Node.js
               uses: actions/setup-node@v4
               with:
                 node-version: 20
                 cache: 'pnpm'

             - name: Install dependencies
               run: pnpm install

             - name: Run type check
               run: pnpm turbo type-check

             - name: Run linter
               run: pnpm turbo lint

             - name: Run tests
               run: pnpm turbo test

             - name: Build
               run: pnpm turbo build
       ```
  </action>
  <verify>
    - `.github/workflows/ci.yml` exists
    - `grep "pnpm turbo" .github/workflows/ci.yml` shows turbo commands
    - `grep "node-version: 20" .github/workflows/ci.yml` confirms Node 20
  </verify>
  <done>GitHub Actions CI workflow created with type-check, lint, test, and build steps using Turborepo</done>
</task>

<task type="auto">
  <name>Task 8: Install dependencies and verify monorepo builds</name>
  <files>None (verification task)</files>
  <action>
    Run installation and verification:

    1. Install all dependencies:
       ```bash
       cd /Users/renee/gsd/music-composer
       pnpm install
       ```

    2. Run Turborepo type-check:
       ```bash
       pnpm turbo type-check
       ```

    3. Run Turborepo lint:
       ```bash
       pnpm turbo lint
       ```

    4. Run Turborepo build:
       ```bash
       pnpm turbo build
       ```

    5. Run tests:
       ```bash
       pnpm turbo test
       ```

    If any step fails, diagnose and fix the issue before proceeding. Common issues:
    - Missing peer dependencies: Add to package.json and reinstall
    - TypeScript errors: Check tsconfig extends paths
    - ESLint config issues: Verify .eslintrc.js format matches SDK 52 requirements
  </action>
  <verify>
    - `pnpm install` exits with code 0
    - `pnpm turbo type-check` exits with code 0
    - `pnpm turbo lint` exits with code 0
    - `pnpm turbo build` exits with code 0
    - `pnpm turbo test` exits with code 0 (or shows passing tests)
  </verify>
  <done>All dependencies installed and Turborepo pipeline (type-check, lint, build, test) completes successfully</done>
</task>

<task type="auto">
  <name>Task 9: Verify Expo dev server and backend health endpoint</name>
  <files>None (verification task)</files>
  <action>
    Start services and verify they work:

    1. Start PostgreSQL:
       ```bash
       cd /Users/renee/gsd/music-composer
       docker-compose up -d
       ```

    2. Verify PostgreSQL is running:
       ```bash
       docker-compose ps
       # Should show music-composer-db as "Up"
       ```

    3. Create .env from template (for local testing):
       ```bash
       cp .env.example .env
       ```

    4. Start backend in background and test health endpoint:
       ```bash
       cd apps/backend
       pnpm dev &
       sleep 3
       curl http://localhost:3000/health
       # Should return: {"status":"ok","timestamp":"..."}
       ```

    5. Start Expo web dev server and verify it loads:
       ```bash
       cd apps/mobile
       pnpm web
       # Opens browser at http://localhost:8081
       # Should display "Music Composer" text
       ```

    Note: Hot reload verification is manual - make a change to App.tsx and confirm the browser updates automatically without full refresh.

    After verification, stop the dev servers (Ctrl+C).
  </action>
  <verify>
    - `docker-compose ps` shows postgres container running
    - `curl http://localhost:3000/health` returns JSON with status "ok"
    - Expo web server starts without errors
    - Browser shows "Music Composer" text at localhost:8081
  </verify>
  <done>PostgreSQL running in Docker, backend health endpoint responding, Expo web dev server serving the app with hot reload</done>
</task>

</tasks>

<verification>
After all tasks complete, verify the phase success criteria:

1. **Monorepo builds successfully:**
   ```bash
   pnpm turbo build
   # All packages and apps build without errors
   ```

2. **Development server runs with hot reload on web:**
   ```bash
   cd apps/mobile && pnpm web
   # Browser opens, shows app, hot reload works on file changes
   ```

3. **Backend responds to health check:**
   ```bash
   cd apps/backend && pnpm dev &
   curl http://localhost:3000/health
   # Returns {"status":"ok","timestamp":"..."}
   ```

4. **CI/CD pipeline defined:**
   ```bash
   cat .github/workflows/ci.yml
   # Shows workflow with lint, type-check, test, build steps
   ```

Note: iOS simulator and Android emulator testing deferred to Phase 10 per CONTEXT.md (web-first development).
</verification>

<success_criteria>
- pnpm install completes without errors
- turbo type-check passes on all packages
- turbo lint passes on all packages
- turbo build completes successfully
- turbo test runs and passes
- Expo web dev server starts and displays "Music Composer"
- Backend health endpoint returns 200 OK
- PostgreSQL container starts via Docker Compose
- CI workflow file exists with all required steps
</success_criteria>

<output>
After completion, create `.planning/phases/01-project-foundation-setup/01-01-SUMMARY.md` using the summary template.
</output>
