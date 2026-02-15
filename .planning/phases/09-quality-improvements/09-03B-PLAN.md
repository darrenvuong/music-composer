---
phase: 09-quality-improvements
plan: 03B
type: execute
wave: 1
depends_on: ["09-03"]
files_modified:
  - apps/web/src/services/api.ts
  - apps/backend/src/routes/export.ts
autonomous: true

must_haves:
  truths:
    - "User sees meaningful error message when backend is unavailable"
    - "Export progress is visible to user during download"
    - "Export failures show specific error (not generic 'failed')"
  artifacts:
    - path: "apps/web/src/services/api.ts"
      provides: "Export API with health check and error handling"
      contains: "checkExportHealth"
  key_links:
    - from: "apps/web/src/services/api.ts"
      to: "/api/export/health"
      via: "health check before export"
      pattern: "export.*health"
---

<objective>
Add health check and improved error handling for MP3 export flow.

Purpose: Users need meaningful feedback when export fails - not generic errors. Health check allows preemptive user feedback before attempting long export.

Output: Export API client with health check and user-friendly error messages.
</objective>

<execution_context>
@/Users/renee/.claude/get-shit-done/workflows/execute-plan.md
@/Users/renee/.claude/get-shit-done/templates/summary.md
</execution_context>

<context>
@.planning/PROJECT.md
@.planning/phases/09-quality-improvements/09-CONTEXT.md
@apps/web/src/services/api.ts
@apps/backend/src/routes/export.ts
</context>

<tasks>

<task type="auto">
  <name>Task 1: Add export health check endpoint</name>
  <files>apps/backend/src/routes/export.ts</files>
  <action>
Add a health check endpoint to the export router:

```typescript
// GET /api/export/health
router.get('/health', async (req, res) => {
  try {
    // Check if audio rendering dependencies are available
    // (e.g., sfizz binary, soundfonts directory exists)
    const healthStatus = {
      status: 'ok',
      timestamp: new Date().toISOString(),
      // Add any dependency checks here
    };
    res.json(healthStatus);
  } catch (error) {
    res.status(503).json({
      status: 'error',
      error: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});
```

This endpoint returns quickly and indicates if the export service is ready.
  </action>
  <verify>`curl http://localhost:3001/api/export/health` returns `{"status":"ok",...}`</verify>
  <done>Health check endpoint exists and returns status</done>
</task>

<task type="auto">
  <name>Task 2: Update web app API client for export</name>
  <files>apps/web/src/services/api.ts</files>
  <action>
1. Add health check function:
   ```typescript
   export async function checkExportHealth(): Promise<boolean> {
     try {
       const response = await fetch(`${API_BASE_URL}/api/export/health`, {
         method: 'GET',
         signal: AbortSignal.timeout(5000), // 5 second timeout
       });
       const data = await response.json();
       return data.status === 'ok';
     } catch {
       return false;
     }
   }
   ```

2. Update export function with better error handling:
   ```typescript
   export async function exportAudio(
     composition: Composition,
     format: 'mp3' | 'wav' = 'mp3',
     quality: 'standard' | 'high' | 'studio' = 'high'
   ): Promise<Blob> {
     const response = await fetch(`${API_BASE_URL}/api/export/audio`, {
       method: 'POST',
       headers: {
         'Content-Type': 'application/json',
       },
       body: JSON.stringify({ composition, format, quality }),
     });

     if (!response.ok) {
       // Try to get error message from response
       const error = await response.json().catch(() => ({ error: 'Export failed' }));
       throw new Error(error.error || `Export failed: ${response.status}`);
     }

     return response.blob();
   }
   ```

3. Add request ID for debugging (optional):
   ```typescript
   const requestId = crypto.randomUUID();
   console.log(`[export] Starting export ${requestId}`);
   ```
  </action>
  <verify>Run `pnpm --filter web build` - compiles without errors</verify>
  <done>API client has health check and improved error handling</done>
</task>

</tasks>

<verification>
1. Health check: `curl http://localhost:3001/api/export/health` returns status ok
2. Build: `pnpm --filter web build` succeeds
3. Manual: With backend stopped, web app export shows "Backend unavailable" (not generic error)
</verification>

<success_criteria>
- Health check endpoint exists and returns quickly
- API client checks health before export (or handles errors gracefully)
- Export errors show meaningful messages to user
</success_criteria>

<output>
After completion, create `.planning/phases/09-quality-improvements/09-03B-SUMMARY.md`
</output>
