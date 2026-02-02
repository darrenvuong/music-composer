/**
 * Centralized API client with user-friendly error handling.
 */

/**
 * User-friendly error messages for common HTTP status codes.
 */
const ERROR_MESSAGES: Record<number, string> = {
  400: 'Invalid request. Please check your input.',
  401: 'Please sign in to continue.',
  403: "You don't have permission for this action.",
  404: 'The requested resource was not found.',
  429: 'Too many requests. Please wait a moment.',
  500: 'Server error. Please try again later.',
};

const DEFAULT_ERROR_MESSAGE = 'An error occurred. Please try again.';
const NETWORK_ERROR_MESSAGE = 'Connection failed. Check your internet.';

/**
 * Custom error class for API errors with user-friendly messages.
 */
export class ApiError extends Error {
  readonly statusCode: number;
  readonly userMessage: string;

  constructor(message: string, statusCode: number, userMessage: string) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.userMessage = userMessage;

    // Maintains proper stack trace for where error was thrown (V8 engines)
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, ApiError);
    }
  }
}

/**
 * Get user-friendly error message for an HTTP status code.
 */
function getUserMessage(statusCode: number): string {
  return ERROR_MESSAGES[statusCode] || DEFAULT_ERROR_MESSAGE;
}

/**
 * Make an API request with proper error handling.
 * Throws ApiError with user-friendly messages on failure.
 *
 * @param url - The URL to fetch
 * @param options - Optional fetch options (RequestInit)
 * @returns Promise resolving to the parsed JSON response
 * @throws ApiError on HTTP errors or network failures
 */
export async function apiRequest<T>(url: string, options?: RequestInit): Promise<T> {
  try {
    const response = await fetch(url, options);

    if (!response.ok) {
      throw new ApiError(
        `HTTP ${response.status}: ${response.statusText}`,
        response.status,
        getUserMessage(response.status)
      );
    }

    return response.json() as Promise<T>;
  } catch (error) {
    // Re-throw ApiError as-is
    if (error instanceof ApiError) {
      throw error;
    }

    // Wrap network errors with user-friendly message
    throw new ApiError(
      error instanceof Error ? error.message : 'Network error',
      0,
      NETWORK_ERROR_MESSAGE
    );
  }
}
