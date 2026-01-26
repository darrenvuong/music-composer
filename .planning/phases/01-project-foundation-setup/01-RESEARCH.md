# Phase 1: Project Foundation & Setup - Research

**Researched:** 2026-01-26
**Domain:** React Native + Expo monorepo with web, mobile, and backend
**Confidence:** HIGH

## Summary

Modern Expo SDK 52 (released November 2024, latest stable as of January 2026) has first-class monorepo support with automatic Metro configuration. The established pattern for cross-platform React Native apps uses Turborepo for task orchestration, pnpm workspaces for dependency management, and the apps/packages directory structure. Expo SDK 52+ automatically detects monorepos and configures Metro without manual intervention, eliminating the Metro bundler configuration issues that plagued earlier versions.

The web platform is supported through react-native-web, which Expo bundles automatically when you install react-dom and react-native-web. Development workflow uses Fast Refresh (hot reload) across all platforms with Metro bundler. For CI/CD, GitHub Actions with Turborepo's remote caching provides optimal build performance in monorepos.

**Primary recommendation:** Use Expo SDK 52, pnpm workspaces with `node-linker=hoisted`, and Turborepo for task orchestration. Adopt the standard apps/packages structure with TypeScript strict mode throughout.

## Standard Stack

The established libraries/tools for this domain:

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| Expo SDK | 52+ | Cross-platform framework | Official React Native framework with monorepo auto-detection (SDK 52+) |
| React Native | 0.76.x | Mobile runtime | Bundled with Expo SDK 52 (supports 0.76 default, 0.77 opt-in) |
| react-native-web | Latest | Web platform adapter | Official web support, automatically bundled by Expo |
| Turborepo | Latest | Monorepo task runner | Industry standard for JS/TS monorepo orchestration with intelligent caching |
| pnpm | 8.x | Package manager | Fastest package manager with workspace protocol support |
| TypeScript | 5.x | Type system | Required for strict mode, project references in monorepos |
| Node.js | 20 LTS | Runtime | Required by Expo SDK 52+, long-term support |
| PostgreSQL | 16 | Database | Latest stable, Docker-compatible |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| @expo/metro-config | Bundled with expo | Metro bundler config | Auto-configured for monorepos in SDK 52+ |
| jest-expo | Latest | Jest preset | Testing Expo apps - mocks native SDK, handles config |
| @testing-library/react-native | Latest | Component testing | Official replacement for deprecated react-test-renderer (React 19+ compatible) |
| eslint-config-expo | Latest | ESLint preset | Flat config format in SDK 53+, legacy in SDK 52 |
| prettier | Latest | Code formatting | Integrates with ESLint via eslint-plugin-prettier |
| VexFlow | 5.x | Music notation rendering | Latest stable (note: v4 is outdated, v5 current) |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Turborepo | Nx | Nx has more features but higher complexity, Turborepo simpler for JS/TS |
| pnpm | Yarn/npm | pnpm fastest, Yarn more compatible with Expo historically, npm lacks workspace protocol |
| Expo SDK | React Native CLI | Expo recommended by React Native team (2025), CLI for advanced native customization |
| node-linker=hoisted | isolated (default) | Hoisted required for React Native/Android builds despite SDK 54+ supporting isolated |

**Installation:**
```bash
# Initialize monorepo
mkdir music-composer && cd music-composer
pnpm init

# Install Turborepo
pnpm add turbo --save-dev --workspace-root

# Create Expo app (will create with SDK 52)
cd apps
npx create-expo-app mobile --template blank-typescript
cd ..

# Install web support in mobile app
cd apps/mobile
npx expo install react-dom react-native-web @expo/metro-runtime
cd ../..

# Install testing dependencies
pnpm add -D jest-expo @testing-library/react-native @testing-library/jest-native --filter mobile

# Install linting
pnpm add -D eslint prettier eslint-config-expo eslint-plugin-prettier eslint-config-prettier --workspace-root
```

## Architecture Patterns

### Recommended Project Structure
```
music-composer/
├── apps/
│   ├── web/                    # Web-specific entry (optional if using mobile for web)
│   ├── mobile/                 # Expo app (serves web + mobile)
│   │   ├── app/                # Expo Router app directory
│   │   ├── ios/                # Native iOS code (Swift for audio)
│   │   ├── android/            # Native Android code (Kotlin for audio)
│   │   ├── metro.config.js     # Metro config (minimal, extends expo/metro-config)
│   │   ├── app.json            # Expo config
│   │   └── package.json        # App dependencies
│   └── backend/                # Node.js API
│       ├── src/
│       ├── package.json
│       └── tsconfig.json
├── packages/
│   ├── music-engine/           # Shared music logic (reusable in backend)
│   │   ├── src/
│   │   ├── package.json        # "main": "./src/index.ts", "types": "./src/index.ts"
│   │   └── tsconfig.json       # Extends from root tsconfig.base.json
│   ├── types/                  # Shared TypeScript types (frontend/backend contract)
│   ├── ui/                     # Shared React components (web + mobile)
│   ├── api-client/             # API client (shared by web + mobile)
│   ├── audio-bridge/           # Audio abstraction layer
│   └── utils/                  # Utility functions
├── .github/
│   └── workflows/
│       └── ci.yml              # GitHub Actions workflow
├── pnpm-workspace.yaml         # pnpm workspace config
├── .npmrc                      # node-linker=hoisted
├── turbo.json                  # Turborepo pipeline config
├── tsconfig.base.json          # Base TypeScript config
├── .editorconfig               # Editor consistency
├── .eslintrc.js or eslint.config.js  # ESLint config
├── .prettierrc                 # Prettier config
├── docker-compose.yml          # PostgreSQL for local dev
├── .env.example                # Environment variable template
└── package.json                # Root package.json (private: true, workspaces)
```

### Pattern 1: pnpm Workspace + Turborepo Setup

**What:** Configure pnpm workspaces with Turborepo for monorepo task orchestration

**When to use:** Always in monorepo setups with multiple apps/packages

**Example:**

**pnpm-workspace.yaml:**
```yaml
packages:
  - 'apps/*'
  - 'packages/*'
```

**.npmrc:**
```
# Required for React Native/Expo with pnpm
# Workaround for Metro symlink issues
node-linker=hoisted
```

**Root package.json:**
```json
{
  "name": "music-composer",
  "version": "1.0.0",
  "private": true,
  "scripts": {
    "dev": "turbo dev",
    "build": "turbo build",
    "test": "turbo test",
    "lint": "turbo lint",
    "type-check": "turbo type-check",
    "format": "prettier --write \"**/*.{ts,tsx,js,jsx,json,md}\""
  },
  "devDependencies": {
    "turbo": "latest",
    "prettier": "latest",
    "typescript": "^5.0.0"
  }
}
```

**turbo.json:**
```json
{
  "$schema": "https://turbo.build/schema.json",
  "globalDependencies": ["**/.env"],
  "pipeline": {
    "build": {
      "dependsOn": ["^build"],
      "outputs": ["dist/**", ".next/**", ".expo/**"]
    },
    "test": {
      "dependsOn": ["build"],
      "outputs": ["coverage/**"]
    },
    "lint": {},
    "type-check": {},
    "dev": {
      "cache": false,
      "persistent": true
    }
  }
}
```

### Pattern 2: TypeScript Project References for Monorepo

**What:** Use TypeScript composite projects with strict mode for type safety across packages

**When to use:** Always when sharing TypeScript code across packages

**Example:**

**Root tsconfig.base.json:**
```json
{
  "compilerOptions": {
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "moduleResolution": "bundler",
    "resolveJsonModule": true,
    "isolatedModules": true,
    "noEmit": true,
    "jsx": "react-native"
  },
  "exclude": ["node_modules"]
}
```

**Package tsconfig.json (extends base):**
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

### Pattern 3: Expo Metro Config for Monorepo (SDK 52+)

**What:** Minimal Metro configuration that extends Expo's auto-configured monorepo support

**When to use:** Always in Expo apps within monorepos (SDK 52+)

**Example:**

**apps/mobile/metro.config.js:**
```javascript
// SDK 52+ auto-configures for monorepos - minimal config needed
const { getDefaultConfig } = require('expo/metro-config');

const config = getDefaultConfig(__dirname);

module.exports = config;
```

**Note:** For SDK 52+, Expo automatically configures:
- `watchFolders` for workspace root
- `resolver.nodeModulesPath` for monorepo resolution
- `resolver.extraNodeModules` for workspace packages

If migrating from SDK <52, remove manual `watchFolders`, `resolver.nodeModulesPath`, and `resolver.disableHierarchicalLookup` settings, then run `npx expo start --clear`.

### Pattern 4: Shared Package with Exports

**What:** Use package.json "exports" field to define package entry points

**When to use:** For all internal packages to enable tree-shaking and clear APIs

**Example:**

**packages/music-engine/package.json:**
```json
{
  "name": "music-engine",
  "version": "0.0.0",
  "main": "./src/index.ts",
  "types": "./src/index.ts",
  "exports": {
    ".": "./src/index.ts",
    "./notation": "./src/notation.ts",
    "./playback": "./src/playback.ts"
  },
  "scripts": {
    "type-check": "tsc --noEmit"
  },
  "dependencies": {
    "vexflow": "^5.0.0"
  },
  "devDependencies": {
    "typescript": "^5.0.0"
  }
}
```

**Consuming in app:**
```typescript
// Apps reference packages as dependencies
// apps/mobile/package.json
{
  "dependencies": {
    "music-engine": "workspace:*",
    "types": "workspace:*",
    "ui": "workspace:*"
  }
}
```

```typescript
// Import from packages
import { createScore } from 'music-engine';
import { Button } from 'ui';
import type { Score } from 'types';
```

### Pattern 5: Environment Variables with Expo

**What:** Use EXPO_PUBLIC_ prefix for client-side variables accessible in React Native/web

**When to use:** Always for environment-specific configuration

**Example:**

**.env.example:**
```bash
# Public variables (safe to commit structure, not values)
EXPO_PUBLIC_API_URL=http://localhost:3000
EXPO_PUBLIC_ENV=development

# Private variables (backend only, never prefix with EXPO_PUBLIC_)
DATABASE_URL=postgresql://user:pass@localhost:5432/composer
JWT_SECRET=
```

**.env (gitignored):**
```bash
EXPO_PUBLIC_API_URL=http://localhost:3000
EXPO_PUBLIC_ENV=development
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/composer
JWT_SECRET=dev-secret-key
```

**Usage in app:**
```typescript
// Accessible in React Native and web
const apiUrl = process.env.EXPO_PUBLIC_API_URL;
```

**Important:** Never store secrets in EXPO_PUBLIC_ variables - they're visible in compiled app.

### Pattern 6: Docker Compose for PostgreSQL

**What:** Run PostgreSQL in Docker for local development with volume persistence

**When to use:** Always for local backend development

**Example:**

**docker-compose.yml:**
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
      test: ['CMD-ARGS', 'pg_isready', '-U', 'postgres']
      interval: 10s
      timeout: 5s
      retries: 5

volumes:
  postgres_data:
```

**Start database:**
```bash
docker-compose up -d
```

### Anti-Patterns to Avoid

- **Cross-package file access with relative paths:** Never use `../../../packages/foo/src/bar.ts`. Always install as dependency and import.
- **Duplicate native modules:** Use package.json `resolutions` (pnpm) or `overrides` (npm) to enforce single versions of React, React Native, and native modules.
- **Committing .env files:** Always gitignore .env, provide .env.example template.
- **Not using workspace protocol:** Use `"workspace:*"` in package.json dependencies for local packages (prevents npm registry resolution).
- **Manual Metro configuration in SDK 52+:** Expo auto-configures for monorepos, manual config often breaks things.
- **Using node-linker=isolated with React Native:** Despite SDK 54+ support, hoisted mode more reliable for Android builds.

## Don't Hand-Roll

Problems that look simple but have existing solutions:

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Music notation rendering | Custom SVG/Canvas renderer | VexFlow 5.x | Handles complex notation rules, stem directions, beaming, accidentals, spacing - extremely complex domain |
| Monorepo task orchestration | Shell scripts or npm-run-all | Turborepo | Intelligent caching, task dependencies, parallel execution, remote cache support |
| React Native web bundling | Custom webpack config | Expo's Metro with react-native-web | Expo handles platform-specific code, asset loading, Fast Refresh, optimized bundling |
| Metro monorepo config (SDK 52+) | Manual watchFolders/resolver | Expo auto-configuration | SDK 52+ detects monorepos automatically, manual config causes issues |
| Component testing | Custom test utils | @testing-library/react-native + jest-expo | Handles native SDK mocking, React Native Testing Library best practice, React 19+ compatible |
| ESLint config | Custom rules from scratch | eslint-config-expo | Expo-optimized rules, handles React Native specifics, Flat config in SDK 53+ |
| Environment variable loading | Custom dotenv setup | Expo's EXPO_PUBLIC_ system | Built into Expo CLI, automatic .env file resolution, works with EAS |

**Key insight:** Cross-platform tooling (Metro, Expo, React Native) has extremely complex edge cases around module resolution, native code, and bundling. Always use official tools rather than custom solutions.

## Common Pitfalls

### Pitfall 1: Using node-linker=isolated with React Native

**What goes wrong:** Android builds fail with cryptic errors despite SDK 54+ claiming support for isolated dependencies.

**Why it happens:** React Native's Metro bundler and native build systems expect certain dependency layouts. Many React Native libraries still assume hoisted node_modules structure.

**How to avoid:** Always use `node-linker=hoisted` in .npmrc for React Native/Expo projects with pnpm.

**Warning signs:**
- Android build errors about missing modules
- "Unable to resolve module" errors during bundling
- Metro cache issues after dependency changes

**Example .npmrc:**
```
node-linker=hoisted
```

### Pitfall 2: Forgetting to Clear Metro Cache After Config Changes

**What goes wrong:** Metro reuses stale cache after changing metro.config.js, package.json, or environment variables, causing mysterious errors or outdated code.

**Why it happens:** Metro aggressively caches for performance. Cache is unaware of dependencies on environment variables or configuration files.

**How to avoid:** Always run `npx expo start --clear` after:
- Changing metro.config.js
- Installing new packages
- Modifying environment variables used in code
- Switching branches with different dependencies

**Warning signs:**
- Changes not appearing in app
- "Unable to resolve module" for newly installed packages
- Environment variables showing stale values

### Pitfall 3: Duplicating Native Modules Across Workspace

**What goes wrong:** Build fails with errors like "Multiple versions of React Native found" or native module initialization errors.

**Why it happens:** React Native can only compile one version of native modules per app. pnpm/yarn workspaces may install different versions in different packages.

**How to avoid:** Use package.json `overrides` (pnpm) to force single versions:

```json
{
  "pnpm": {
    "overrides": {
      "react": "18.2.0",
      "react-native": "0.76.5"
    }
  }
}
```

**Warning signs:**
- Native module crashes
- "NativeModule X is null" errors
- Red screen: "Multiple versions of Y found"

### Pitfall 4: Using EXPO_PUBLIC_ for Secrets

**What goes wrong:** Secrets committed to compiled app bundle, visible in plain text.

**Why it happens:** All EXPO_PUBLIC_ variables are inlined at build time and included in JS bundle. Anyone can decompile and read them.

**How to avoid:**
- **Never** prefix secrets with EXPO_PUBLIC_
- Backend-only secrets (DATABASE_URL, API keys) go in backend .env only
- Client needs API tokens: Use backend proxy, never embed in app

**Warning signs:**
- Database URLs in mobile app code
- API keys in EXPO_PUBLIC_ variables
- Authentication secrets in frontend environment files

### Pitfall 5: Not Using Workspace Protocol for Local Packages

**What goes wrong:** npm registry versions installed instead of local packages, or installation fails for unpublished packages.

**Why it happens:** Using `"*"` or version ranges may resolve to published packages if they exist. npm doesn't support workspace protocol at all.

**How to avoid:** Always use `"workspace:*"` for local package dependencies:

```json
{
  "dependencies": {
    "music-engine": "workspace:*",
    "types": "workspace:*"
  }
}
```

**Warning signs:**
- Changes in local packages not reflected in consuming apps
- "Package not found" for unpublished local packages
- Installing from npm registry despite local package existing

### Pitfall 6: Flat ESLint Config in SDK 52 or Earlier

**What goes wrong:** ESLint fails to load config, throws parsing errors.

**Why it happens:** Expo SDK 53+ uses Flat config format, but SDK 52 and earlier only support legacy format.

**How to avoid:**
- **SDK 52 and earlier:** Use `.eslintrc.js` (legacy format)
- **SDK 53+:** Use `eslint.config.js` (Flat config format)
- Check SDK version before choosing format

**Example legacy config (SDK 52):**
```javascript
module.exports = {
  extends: ['expo', 'prettier'],
  plugins: ['prettier'],
  rules: {
    'prettier/prettier': 'error',
  },
};
```

### Pitfall 7: Accessing Cross-Package Files with Relative Paths

**What goes wrong:** IDE autocomplete works but builds fail, or Metro can't resolve modules.

**Why it happens:** Metro and TypeScript have different resolution strategies. Relative paths bypass package boundaries and break bundler assumptions.

**How to avoid:** Always install packages as dependencies and import conventionally:

**Wrong:**
```typescript
import { foo } from '../../../packages/utils/src/bar';
```

**Correct:**
```typescript
// In package.json: "dependencies": { "utils": "workspace:*" }
import { foo } from 'utils/bar';
```

**Warning signs:**
- TypeScript happy but Metro throws errors
- Works in one app but fails in another
- "Unable to resolve module" for sibling packages

## Code Examples

Verified patterns from official sources:

### GitHub Actions Workflow for Turborepo Monorepo

Source: [Turborepo GitHub Actions Documentation](https://turborepo.dev/docs/guides/ci-vendors/github-actions)

```yaml
# .github/workflows/ci.yml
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

### ESLint + Prettier Integration (Flat Config for SDK 53+)

Source: [Expo ESLint Documentation](https://docs.expo.dev/guides/using-eslint/)

```javascript
// eslint.config.js (for SDK 53+)
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');
const eslintPluginPrettierRecommended = require('eslint-plugin-prettier/recommended');

module.exports = defineConfig([
  expoConfig,
  eslintPluginPrettierRecommended,
  { ignores: ['dist/*', '.expo/*', 'node_modules/*'] },
]);
```

### ESLint + Prettier Integration (Legacy Config for SDK 52)

Source: [Expo ESLint Documentation](https://docs.expo.dev/guides/using-eslint/)

```javascript
// .eslintrc.js (for SDK 52 and earlier)
module.exports = {
  extends: ['expo', 'prettier'],
  ignorePatterns: ['/dist/*', '/.expo/*'],
  plugins: ['prettier'],
  rules: {
    'prettier/prettier': 'error',
  },
};
```

### Prettier Configuration

```json
{
  "semi": true,
  "trailingComma": "es5",
  "singleQuote": true,
  "printWidth": 100,
  "tabWidth": 2
}
```

### EditorConfig

Source: [EditorConfig for TypeScript Monorepos](https://syskool.com/setting-up-editorconfig-for-typescript-monorepos/)

```ini
# .editorconfig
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

### Component Test with React Testing Library

Source: [Expo Unit Testing Documentation](https://docs.expo.dev/develop/unit-testing/)

```typescript
// __tests__/Button.test.tsx
import { render, screen } from '@testing-library/react-native';
import Button from '../Button';

describe('Button', () => {
  it('renders correctly', () => {
    render(<Button title="Press me" onPress={() => {}} />);
    expect(screen.getByText('Press me')).toBeOnTheScreen();
  });

  it('calls onPress when pressed', () => {
    const onPress = jest.fn();
    render(<Button title="Press me" onPress={onPress} />);

    fireEvent.press(screen.getByText('Press me'));
    expect(onPress).toHaveBeenCalledTimes(1);
  });
});
```

### Jest Configuration with jest-expo

Source: [Expo Unit Testing Documentation](https://docs.expo.dev/develop/unit-testing/)

```javascript
// jest.config.js
module.exports = {
  preset: 'jest-expo',
  transformIgnorePatterns: [
    'node_modules/(?!((jest-)?react-native|@react-native(-community)?)|expo(nent)?|@expo(nent)?/.*|@expo-google-fonts/.*|react-navigation|@react-navigation/.*|@unimodules/.*|unimodules|sentry-expo|native-base|react-native-svg)',
  ],
  collectCoverageFrom: [
    '**/*.{ts,tsx}',
    '!**/*.d.ts',
    '!**/node_modules/**',
    '!**/.expo/**',
  ],
};
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Manual Metro config for monorepos | Expo auto-configures (SDK 52+) | November 2024 | Eliminates common Metro resolution errors, no watchFolders needed |
| react-test-renderer | @testing-library/react-native | 2023-2024 | react-test-renderer doesn't support React 19+, Testing Library best practice |
| ESLint legacy config | Flat config format (SDK 53+) | Expected Spring 2025 | Modern ESLint standard, better TypeScript integration |
| Expo Go single SDK support | Expo Go only supports latest SDK | SDK 51 (May 2024) | Must upgrade SDK to use Expo Go, forces staying current |
| Yarn for Expo monorepos | pnpm with node-linker=hoisted | 2024-2025 | pnpm faster, workspace protocol better, hoisted mode required |
| VexFlow 4.x | VexFlow 5.x | 2024 | TypeScript rewrite, better tree-shaking, modern API |
| React Native 0.73 | React Native 0.76 (SDK 52) | November 2024 | Performance improvements, new architecture stable |
| Node.js 18 | Node.js 20 LTS required | SDK 50 (January 2024) | Minimum version for Expo SDK 50+ |

**Deprecated/outdated:**
- **@expo/webpack-config**: Replaced by Metro for web bundling (SDK 50+), Metro now universal bundler
- **EXPO_USE_METRO_WORKSPACE_ROOT**: Enabled by default (SDK 52+), use EXPO_NO_METRO_WORKSPACE_ROOT to disable
- **Manual monorepo Metro config**: SDK 52+ auto-detects, manual config causes conflicts
- **react-native init**: React Native team recommends framework-first approach (Expo) as of 2025
- **Expo SDK 50 and earlier for new projects**: Use SDK 52+ for automatic monorepo support

## Open Questions

Things that couldn't be fully resolved:

1. **VexFlow 5.x React Native Integration**
   - What we know: VexFlow 5.x is current stable version, outputs to HTML Canvas and SVG
   - What's unclear: React Native integration packages (react-native-vexflow) are outdated (4+ years old). Canvas support in React Native requires additional native modules (react-native-canvas or react-native-skia)
   - Recommendation: Verify VexFlow 5.x works with react-native-web for web platform (likely works). For native mobile, investigate react-native-skia for Canvas rendering or use WebView as fallback. This is Phase 3 concern (Music Notation Display), not Phase 1 blocker.

2. **EAS Build with pnpm Monorepos**
   - What we know: EAS (Expo Application Services) internally assumes Yarn, not pnpm
   - What's unclear: Whether EAS works seamlessly with pnpm monorepos or requires workarounds in 2026
   - Recommendation: Phase 1 focuses on local dev environment. EAS Build is Phase 10 (Cross-Platform Deployment). Document this for future investigation.

3. **Native Audio Modules (iOS Swift, Android Kotlin) in Monorepo**
   - What we know: Native modules live in apps/mobile/ios/ and apps/mobile/android/, not separate packages
   - What's unclear: Best practices for structuring Swift/Kotlin code within Expo app (custom native modules vs Expo modules API)
   - Recommendation: Phase 1 doesn't implement audio modules. Phase 4 (Audio Playback) needs separate research on Expo Modules API for custom native modules.

## Sources

### Primary (HIGH confidence)
- [Expo Monorepo Guide](https://docs.expo.dev/guides/monorepos/) - Official monorepo setup, SDK 52+ auto-configuration
- [Expo Web Development](https://docs.expo.dev/workflow/web/) - react-native-web setup, Metro for web
- [Expo ESLint Guide](https://docs.expo.dev/guides/using-eslint/) - ESLint + Prettier integration, Flat config
- [Expo Environment Variables](https://docs.expo.dev/guides/environment-variables/) - EXPO_PUBLIC_ system, .env file resolution
- [Expo Unit Testing](https://docs.expo.dev/develop/unit-testing/) - jest-expo, @testing-library/react-native setup
- [Turborepo Structuring Guide](https://turborepo.dev/docs/crafting-your-repository/structuring-a-repository) - apps/packages structure, workspace patterns
- [Turborepo GitHub Actions](https://turborepo.dev/docs/guides/ci-vendors/github-actions) - CI/CD workflow, caching
- [Expo SDK 52 Changelog](https://expo.dev/changelog/2024-11-12-sdk-52) - Release notes, React Native 0.76/0.77 support
- [Expo SDK 51 Changelog](https://expo.dev/changelog/2024-05-07-sdk-51) - Historical context, Expo Go single SDK

### Secondary (MEDIUM confidence)
- [byCedric/expo-monorepo-example](https://github.com/byCedric/expo-monorepo-example) - Reference implementation, GitHub Actions workflows
- [Medium: Turborepo + PNPM Monorepo 2025](https://medium.com/@TheblogStacker/2025-monorepo-that-actually-scales-turborepo-pnpm-for-next-js-ab4492fbde2a) - Practical monorepo patterns
- [Medium: Expo + pnpm Monorepo Working Config](https://medium.com/code-sense/how-i-finally-got-a-react-native-monorepo-working-with-turbo-pnpm-and-an-expo-shell-after-c8afd85522ea) - node-linker=hoisted requirement
- [Setting Up a Modern Web Development Environment in 2025](https://dev.to/hasanulmukit/setting-up-a-modern-web-development-environment-in-2025-3i59) - EditorConfig patterns
- [Syskool: EditorConfig for TypeScript Monorepos](https://syskool.com/setting-up-editorconfig-for-typescript-monorepos/) - EditorConfig examples
- [VexFlow npm Package](https://www.npmjs.com/package/vexflow) - Current version information (5.x)

### Tertiary (LOW confidence)
- [react-native-vexflow npm](https://www.npmjs.com/package/react-native-vexflow) - Outdated (4 years), needs verification for v5
- WebSearch results on Docker Compose patterns - General practices, not Expo-specific
- Community blog posts on ESLint/Prettier - Examples verified against official docs

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH - Official Expo SDK 52 documentation, Turborepo docs, verified versions
- Architecture: HIGH - Official Expo monorepo guide, Turborepo structuring docs, reference implementations
- Pitfalls: HIGH - Expo GitHub issues, official documentation caveats, verified in expo-monorepo-example

**Research date:** 2026-01-26
**Valid until:** ~30 days (Expo SDK 53 expected Spring 2025, may change patterns)

**Critical validation needed:**
- VexFlow 5.x integration with React Native (test in Phase 3)
- EAS Build compatibility with pnpm monorepos (verify in Phase 10)
- Native audio module patterns with Expo Modules API (research in Phase 4)
