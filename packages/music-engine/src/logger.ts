/**
 * Centralized logging utility for consistent error logging and debugging.
 *
 * Provides structured logging with timestamps and context, enabling:
 * - Consistent log formatting across packages
 * - Context-aware error reporting (component, action)
 * - Debug-level filtering in production
 * - Future integration with error tracking services
 */

export type LogLevel = 'debug' | 'info' | 'warn' | 'error';

/**
 * Context for log messages, providing structured metadata about where and why
 * the log was generated.
 */
export interface LogContext {
  /** The component or module where the log originated */
  component?: string;
  /** The action or operation being performed */
  action?: string;
  /** Additional context-specific properties */
  [key: string]: unknown;
}

/**
 * Formats a log message with timestamp and optional context.
 *
 * @param level - The log level
 * @param message - The log message
 * @param context - Optional context object
 * @returns Formatted log string
 */
export function formatMessage(
  level: LogLevel,
  message: string,
  context?: LogContext
): string {
  const timestamp = new Date().toISOString();
  const levelUpper = level.toUpperCase().padEnd(5);

  let formatted = `[${timestamp}] ${levelUpper} ${message}`;

  if (context) {
    const { component, action, ...rest } = context;
    const parts: string[] = [];

    if (component) parts.push(`component=${component}`);
    if (action) parts.push(`action=${action}`);

    // Add any additional context properties
    for (const [key, value] of Object.entries(rest)) {
      if (value !== undefined) {
        parts.push(`${key}=${JSON.stringify(value)}`);
      }
    }

    if (parts.length > 0) {
      formatted += ` | ${parts.join(' ')}`;
    }
  }

  return formatted;
}

/**
 * Checks if we're in a production environment.
 * Works in both Node.js and browser environments.
 */
function isProduction(): boolean {
  // Check for Node.js environment variable (works in bundled code too)
  if (typeof process !== 'undefined' && process.env) {
    return process.env.NODE_ENV === 'production';
  }
  return false;
}

/**
 * Logger utility with structured logging methods.
 *
 * Usage:
 * ```ts
 * import { logger } from 'music-engine';
 *
 * // Simple logging
 * logger.info('Application started');
 *
 * // With context
 * logger.warn('Slow response', { component: 'API', action: 'fetch' });
 *
 * // Error with error object
 * logger.error('Failed to export', error, { component: 'useExport', action: 'exportMidi' });
 * ```
 */
export const logger = {
  /**
   * Log debug information. Only logs in non-production environments.
   */
  debug(message: string, context?: LogContext): void {
    if (!isProduction()) {
      console.debug(formatMessage('debug', message, context));
    }
  },

  /**
   * Log informational messages.
   */
  info(message: string, context?: LogContext): void {
    console.info(formatMessage('info', message, context));
  },

  /**
   * Log warning messages.
   */
  warn(message: string, context?: LogContext): void {
    console.warn(formatMessage('warn', message, context));
  },

  /**
   * Log error messages with optional error object and context.
   *
   * @param message - Human-readable error description
   * @param error - Optional Error object or unknown thrown value
   * @param context - Optional context about where the error occurred
   */
  error(message: string, error?: unknown, context?: LogContext): void {
    const formatted = formatMessage('error', message, context);
    if (error) {
      console.error(formatted, error);
    } else {
      console.error(formatted);
    }
  },
};
