# Phase 8: Web Usability & Launch Readiness - Research

**Researched:** 2026-02-02
**Domain:** Web UX polish, onboarding, error handling, responsive design, deployment
**Confidence:** HIGH

## Summary

This research analyzed competitor music notation apps (Flat.io, MuseScore, Noteflight, Hookpad, Soundtrap, BandLab) to identify UX best practices and established patterns for web application polish. The phase focuses on five key areas: technical foundation (API error handling, code consolidation), onboarding UX, responsive design, error/loading states, and production deployment.

Key findings: (1) Progressive onboarding with contextual tooltips outperforms front-loaded tutorials, (2) Toast notifications are preferred over inline errors for async operations, (3) Sonner is the recommended toast library for modern React apps, (4) React Joyride is the standard for product tours, (5) Vercel is the ideal deployment platform for Vite SPAs with minimal configuration.

**Primary recommendation:** Implement a 3-step progressive onboarding flow with React Joyride, add Sonner for toast notifications, use react-error-boundary for graceful error handling, and deploy to Vercel with SPA routing configuration.

## Competitor UX Analysis

### Flat.io
**Onboarding:** Step-by-step tutorial for first-time users - "Create your first score, discover the interface, input your first notes"
**Input Methods:** Click-based entry, keyboard shortcuts, MIDI device support, import existing scores
**Unique Strength:** Real-time collaboration, 90+ instruments, cross-platform sync (web/iOS/Android)
**Layout:** Notation tools at top, share/export controls integrated, help button with "?" icon

### MuseScore 4
**Interface Layout:**
- Left sidebar: Palettes, Properties, Instruments panels (collapsible)
- Top: Note input toolbar + playback controls
- Central: Score display area
- Status bar at bottom
**Input Methods:** Note input toolbar with duration, accidentals, articulations, tuplets, voice switching
**Unique Strength:** Customizable toolbars (drag/drop repositioning, show/hide icons via gear menu)
**Properties Panel:** Replaced old Inspector - graphical lists instead of dropdown menus

### Hookpad
**Onboarding:** Prominent "Start Creating For Free" CTAs, immediate access without signup
**Input Methods:** Number keys 1-7 for scale degrees (chords and melody), keyboard shortcuts, MIDI drag-and-drop
**Unique Strength:** AI-powered chord suggestions scored by popularity, theory-based guidance
**Limitation:** "Designed for larger screens" - no mobile support, browser-based responsive only
**Warning:** Can be overwhelming for novices - too many settings and theory options visible at once

### Soundtrap
**UX Highlights:** Intuitive interface, works seamlessly across desktop/tablet/phone
**Collaborative Features:** Real-time multi-user editing, comments, video chat, auto-save
**Critique:** Some users report "clunky" visual aspects and confusing UI requiring tutorials

### BandLab
**Onboarding:** Startup sequence asks music preferences for personalization
**Layout:** Prioritizes "track type" and "tools" headers at top, sections for sizable chunks
**Strength:** Discoverability maximized - focused enough to not be overwhelming

## Standard Stack

### Core
| Library | Version | Purpose | Why Standard |
|---------|---------|---------|--------------|
| react-error-boundary | ^5.0 | Error boundaries with fallback UI | Most downloaded, supports reset, HOC patterns |
| sonner | ^2.0 | Toast notifications | Lightweight (165KB), TypeScript-first, modern API |
| react-joyride | ^2.9 | Product tours / onboarding | 7k GitHub stars, MIT license, extensive customization |

### Supporting
| Library | Version | Purpose | When to Use |
|---------|---------|---------|-------------|
| @vercel/analytics | ^1.4 | Production analytics | When deployed to Vercel |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|------------|-----------|----------|
| Sonner | react-toastify | More features (536KB) but larger bundle |
| React Joyride | Intro.js | Simpler but requires commercial license ($9.99+) |
| Vercel | Netlify | Both excellent, Vercel has better Vite integration |

**Installation:**
```bash
pnpm add react-error-boundary sonner react-joyride
```

## Architecture Patterns

### Recommended Project Structure
```
src/
├── components/
│   ├── common/           # Shared UI (Toast, ErrorFallback, LoadingSpinner)
│   ├── onboarding/       # Tour steps, welcome modal
│   └── ...existing...
├── contexts/
│   └── ToastContext.tsx  # Global toast provider
├── hooks/
│   └── useOnboarding.ts  # Tour state management
└── utils/
    └── errorUtils.ts     # Error formatting, user-friendly messages
```

### Pattern 1: Error Boundary with Fallback UI
**What:** Wrap major UI sections with error boundaries that show user-friendly fallback
**When to use:** Around routes, feature sections, third-party integrations
**Example:**
```typescript
// Source: react-error-boundary official docs
import { ErrorBoundary } from 'react-error-boundary';

function ErrorFallback({ error, resetErrorBoundary }) {
  return (
    <div className="error-fallback">
      <h2>Something went wrong</h2>
      <p>{error.message}</p>
      <button onClick={resetErrorBoundary}>Try again</button>
    </div>
  );
}

// Usage
<ErrorBoundary FallbackComponent={ErrorFallback}>
  <ScoreView />
</ErrorBoundary>
```

### Pattern 2: Toast Notifications for Async Operations
**What:** Show non-blocking notifications for success/error states
**When to use:** API calls, export operations, save operations
**Example:**
```typescript
// Source: Sonner documentation
import { toast } from 'sonner';

// In component
const handleExport = async () => {
  const toastId = toast.loading('Exporting audio...');
  try {
    await exportAudio(composition);
    toast.success('Export complete!', { id: toastId });
  } catch (error) {
    toast.error('Export failed. Please try again.', { id: toastId });
  }
};
```

### Pattern 3: Progressive Onboarding Tour
**What:** Contextual tooltips that appear as user explores features
**When to use:** First-time users, after major UI changes
**Example:**
```typescript
// Source: React Joyride docs
import Joyride from 'react-joyride';

const steps = [
  {
    target: '.score-container',
    content: 'This is where your music appears. Click on the staff to add notes.',
    disableBeacon: true,
  },
  {
    target: '.play-btn',
    content: 'Press Play to hear your composition.',
  },
  {
    target: '.editing-panel-toggle',
    content: 'Open the Edit panel to change note durations and add articulations.',
  },
];

<Joyride
  steps={steps}
  continuous
  showProgress
  showSkipButton
  run={isFirstVisit}
  callback={handleTourComplete}
/>
```

### Pattern 4: Responsive Layout with CSS Media Queries
**What:** Adapt layout for tablet (768px+) and desktop (1200px+)
**When to use:** All layout components
**Example:**
```css
/* Mobile-first base styles */
.notation-editor {
  display: flex;
  flex-direction: column;
}

/* Tablet: 768px+ */
@media (min-width: 768px) {
  .notation-editor {
    flex-direction: row;
  }
  .editing-panel {
    width: 280px;
  }
}

/* Desktop: 1200px+ */
@media (min-width: 1200px) {
  .header {
    padding: 12px 24px;
  }
  .score-container {
    padding: 32px;
  }
}
```

### Anti-Patterns to Avoid
- **Front-loading tutorials:** 5+ intro screens explaining features users don't care about yet
- **Silent failures:** API errors that log to console but show nothing to user
- **Device-specific breakpoints:** Hardcoding for specific devices instead of content-based breakpoints
- **Inline error messages everywhere:** Using alert() or inline error text instead of toast system

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Error boundaries | Custom try-catch wrappers | react-error-boundary | Reset functionality, HOC support, maintained |
| Toast notifications | Custom snackbar component | Sonner | Accessibility built-in, stacking, TypeScript |
| Product tours | Manual tooltip positioning | React Joyride | DOM targeting, scroll handling, responsive |
| SPA routing on deploy | Custom server config | Vercel rewrites | One config file, automatic updates |

**Key insight:** These UI patterns have subtle accessibility requirements and edge cases (focus management, keyboard navigation, screen readers) that existing libraries handle properly.

## Common Pitfalls

### Pitfall 1: Error Boundary Placement
**What goes wrong:** Wrapping every component causes visual chaos with scattered error messages
**Why it happens:** Fear of errors propagating
**How to avoid:** Place boundaries at logical divisions (routes, major features, third-party integrations)
**Warning signs:** Multiple error fallbacks visible simultaneously

### Pitfall 2: Toast Overload
**What goes wrong:** Too many toasts stack up, overwhelming users
**Why it happens:** Showing toast for every minor action
**How to avoid:** Use toasts for async operations only, not instant actions. Use `toast.dismiss()` for loading states
**Warning signs:** 3+ toasts visible at once regularly

### Pitfall 3: Onboarding Timing
**What goes wrong:** Tour starts before user can see what they're touring
**Why it happens:** Running tour on component mount before render completes
**How to avoid:** Use `run` prop with delay or trigger after first render cycle
**Warning signs:** Tooltips pointing at wrong elements or nothing

### Pitfall 4: Responsive Panel Collisions
**What goes wrong:** Side panels overlap content on tablet widths
**Why it happens:** Fixed pixel margins without responsive adjustments
**How to avoid:** Use CSS transitions with percentage-based or calc() margins
**Warning signs:** Content hidden behind panels at 768-1024px widths

### Pitfall 5: Vercel SPA Routing
**What goes wrong:** 404 errors on page refresh for client-side routes
**Why it happens:** Vercel tries to find file at path instead of serving index.html
**How to avoid:** Add `vercel.json` with rewrite rule for all paths to index.html
**Warning signs:** Works locally, 404s in production on direct URL access

## Code Examples

### Complete Error Handling Setup
```typescript
// src/components/common/ErrorFallback.tsx
import { FallbackProps } from 'react-error-boundary';
import { toast } from 'sonner';

export function ErrorFallback({ error, resetErrorBoundary }: FallbackProps) {
  // Log to error tracking service
  useEffect(() => {
    console.error('Caught error:', error);
    // Future: Send to Sentry/LogRocket
  }, [error]);

  return (
    <div className="error-fallback" role="alert">
      <h2>Something went wrong</h2>
      <p>{getUserFriendlyMessage(error)}</p>
      <button onClick={resetErrorBoundary}>Try again</button>
    </div>
  );
}

function getUserFriendlyMessage(error: Error): string {
  if (error.message.includes('network')) {
    return 'Connection lost. Check your internet and try again.';
  }
  if (error.message.includes('audio')) {
    return 'Audio playback failed. Try refreshing the page.';
  }
  return 'An unexpected error occurred.';
}
```

### Toast Provider Setup
```typescript
// src/main.tsx
import { Toaster } from 'sonner';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <Toaster
      position="bottom-right"
      richColors
      closeButton
      toastOptions={{
        duration: 4000,
      }}
    />
    <App />
  </React.StrictMode>
);
```

### API Client with User-Friendly Errors
```typescript
// packages/api-client/src/index.ts
export class ApiError extends Error {
  constructor(
    message: string,
    public statusCode: number,
    public userMessage: string
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export async function apiRequest<T>(
  url: string,
  options?: RequestInit
): Promise<T> {
  const response = await fetch(url, options);

  if (!response.ok) {
    const errorMessages: Record<number, string> = {
      400: 'Invalid request. Please check your input.',
      401: 'Please sign in to continue.',
      403: 'You don\'t have permission for this action.',
      404: 'The requested resource was not found.',
      429: 'Too many requests. Please wait a moment.',
      500: 'Server error. Please try again later.',
    };

    throw new ApiError(
      `HTTP ${response.status}`,
      response.status,
      errorMessages[response.status] || 'An error occurred. Please try again.'
    );
  }

  return response.json();
}
```

### Vercel Deployment Config
```json
// vercel.json
{
  "rewrites": [
    { "source": "/(.*)", "destination": "/index.html" }
  ],
  "headers": [
    {
      "source": "/assets/(.*)",
      "headers": [
        { "key": "Cache-Control", "value": "public, max-age=31536000, immutable" }
      ]
    },
    {
      "source": "/(.*)",
      "headers": [
        { "key": "X-Content-Type-Options", "value": "nosniff" }
      ]
    }
  ]
}
```

### Responsive Breakpoints
```css
/* src/styles/breakpoints.css */
:root {
  --bp-tablet: 768px;
  --bp-desktop: 1200px;
  --bp-wide: 1400px;
}

/* Mobile-first: base styles apply to all */
.notation-editor {
  padding: 8px;
}

/* Tablet and up */
@media (min-width: 768px) {
  .notation-editor {
    padding: 16px;
  }

  .header {
    gap: 16px;
  }

  .editing-panel {
    position: fixed;
    right: 0;
    top: 0;
    width: 280px;
    height: 100vh;
  }
}

/* Desktop and up */
@media (min-width: 1200px) {
  .notation-editor {
    padding: 24px;
  }

  .score-container {
    min-width: auto; /* Remove fixed minimum */
    max-width: 1600px;
    margin: 0 auto;
  }
}
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| react-toastify default | Sonner preferred | 2024 | Smaller bundle, better DX |
| Intro.js for tours | React Joyride | 2023 | MIT license, better React integration |
| CRA deployment | Vite + Vercel | 2025 | CRA deprecated, Vite standard |
| Fixed breakpoints | Container queries | 2024 | More portable components |

**Deprecated/outdated:**
- **Create React App (CRA):** Officially deprecated February 2025
- **React Toast Notifications:** Unmaintained, lacks TypeScript
- **Viewport-based media queries only:** Container queries now have wide browser support

## Onboarding Best Practices Summary

Based on competitor analysis and UX research:

### Do:
1. **Get to the "aha moment" fast** - Let users create or play a note within 30 seconds
2. **Use progressive disclosure** - Show tooltips when features are first used, not all upfront
3. **Allow skipping** - Always provide "Skip tour" option
4. **Personalize when possible** - Ask skill level (beginner/intermediate/advanced)
5. **Keep it to 3-5 steps** - More than 5 steps loses users

### Don't:
1. **Require signup to try core features** - Let users compose before committing
2. **Front-load all features** - Don't explain export before they've created anything
3. **Block the UI** - Tooltips should be dismissible, not modal
4. **Explain the obvious** - "Click play to play" wastes user attention

### Recommended Flow for Music Composer:
1. **Welcome modal** (skippable): "Create your first melody in 30 seconds"
2. **Staff interaction hint:** Point to score area, "Click here to add notes"
3. **Play button highlight:** After first note added, "Press Play to hear it"
4. **Creative panel intro:** "Try humming or tapping your rhythm"
5. **Export hint** (deferred): Only show after 4+ notes created

## Open Questions

1. **Audio sample hosting strategy**
   - What we know: SplendidGrandPiano CDN has reliability issues (503 errors)
   - What's unclear: Best approach for production - self-host vs alternative CDN
   - Recommendation: Research in deployment task, may need separate hosting decision

2. **Error tracking service**
   - What we know: Need to capture errors in production
   - What's unclear: Sentry vs LogRocket vs Vercel Analytics for this use case
   - Recommendation: Start with Vercel Analytics (free), add Sentry later if needed

3. **Mobile breakpoint scope**
   - What we know: Current app has min-width: 1200px, not mobile-friendly
   - What's unclear: How much mobile support is needed for "tablet and desktop"
   - Recommendation: Focus on 768px+ (tablet portrait and up), defer phone support

## Sources

### Primary (HIGH confidence)
- React Error Boundary official docs - error handling patterns
- Sonner documentation - toast notification API
- React Joyride GitHub (7k stars) - product tour patterns
- Vercel Vite documentation - SPA deployment configuration
- MuseScore 4 Handbook - toolbar organization patterns

### Secondary (MEDIUM confidence)
- Flat.io Help Center - onboarding flow steps
- Hookpad feature page - chord/melody input methods
- LogRocket blog - toast library comparison
- BrowserStack guide - responsive breakpoint recommendations

### Tertiary (LOW confidence)
- Soundtrap/BandLab app store reviews - UX critiques
- Medium articles on UI trends - 2026 design patterns
- GitHub discussions - community preferences

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH - Official docs and npm trends verify recommendations
- Architecture: HIGH - Patterns from official library documentation
- Onboarding patterns: MEDIUM - Based on competitor observation and UX articles
- Pitfalls: HIGH - Documented in official troubleshooting guides

**Research date:** 2026-02-02
**Valid until:** 2026-03-02 (30 days - stable domain)
