import type { FallbackProps } from 'react-error-boundary';

/**
 * Extract error message from unknown error type.
 */
function getErrorMessage(error: unknown): string {
  if (error instanceof Error) {
    return error.message;
  }
  if (typeof error === 'string') {
    return error;
  }
  return 'An unknown error occurred';
}

/**
 * Fallback component shown when an error is caught by ErrorBoundary.
 * Provides error details and a retry button.
 */
export function ErrorFallback({ error, resetErrorBoundary }: FallbackProps) {
  const errorMessage = getErrorMessage(error);

  return (
    <div
      role="alert"
      style={{
        padding: '40px',
        maxWidth: '600px',
        margin: '40px auto',
        backgroundColor: '#fff3f3',
        border: '1px solid #ffcdd2',
        borderRadius: '8px',
        fontFamily: 'system-ui, sans-serif',
      }}
    >
      <h2 style={{ color: '#c62828', margin: '0 0 16px' }}>
        Something went wrong
      </h2>
      <p style={{ color: '#333', marginBottom: '16px' }}>
        The application encountered an unexpected error. You can try again or reload the page.
      </p>
      <pre
        style={{
          backgroundColor: '#f5f5f5',
          padding: '12px',
          borderRadius: '4px',
          overflow: 'auto',
          fontSize: '13px',
          color: '#d32f2f',
          marginBottom: '16px',
        }}
      >
        {errorMessage}
      </pre>
      <div style={{ display: 'flex', gap: '12px' }}>
        <button
          onClick={resetErrorBoundary}
          style={{
            padding: '10px 20px',
            backgroundColor: '#1976d2',
            color: '#fff',
            border: 'none',
            borderRadius: '4px',
            cursor: 'pointer',
            fontSize: '14px',
            fontWeight: 500,
          }}
        >
          Try again
        </button>
        <button
          onClick={() => window.location.reload()}
          style={{
            padding: '10px 20px',
            backgroundColor: '#757575',
            color: '#fff',
            border: 'none',
            borderRadius: '4px',
            cursor: 'pointer',
            fontSize: '14px',
            fontWeight: 500,
          }}
        >
          Reload page
        </button>
      </div>
    </div>
  );
}
