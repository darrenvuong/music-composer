import { ErrorBoundary } from 'react-error-boundary';
import { NotationEditor } from './components/NotationEditor';
import { ErrorFallback } from './components/ErrorBoundary';

function App() {
  return (
    <ErrorBoundary
      FallbackComponent={ErrorFallback}
      onReset={() => {
        // Reset any app state that might have caused the error
        window.location.reload();
      }}
      onError={(error, info) => {
        // Log error to console for debugging
        console.error('Error caught by boundary:', error);
        console.error('Component stack:', info.componentStack);
      }}
    >
      <NotationEditor />
    </ErrorBoundary>
  );
}

export default App;
