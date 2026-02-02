/**
 * Web app logger wrapper.
 *
 * Re-exports the core logger from music-engine and allows for web-specific
 * extensions like Vercel Analytics, Sentry, or other error tracking services.
 *
 * Usage:
 * ```ts
 * import { logger } from '../utils/logger';
 *
 * logger.error('Export failed', error, { component: 'useExport', action: 'exportPdf' });
 * ```
 */

// Re-export core logger utilities
export { logger, formatMessage } from 'music-engine';
export type { LogLevel, LogContext } from 'music-engine';

// Web-specific extensions can be added here:
// - Vercel Analytics integration
// - Sentry error reporting
// - Custom telemetry
