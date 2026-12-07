import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'An unexpected rendering error occurred.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('[Heroes of Azeroth] Unhandled UI error:', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-canvas p-6 text-ink">
          <div className="sheet-card max-w-lg space-y-4 rounded-xl border-2 border-ornament p-6 shadow-2xl">
            <div className="flex items-center gap-3">
              <AlertTriangle className="h-7 w-7 shrink-0 text-danger" />
              <div>
                <h1 className="font-sheet-serif text-lg font-bold uppercase tracking-wide text-ink">
                  Character Sheet Recovery
                </h1>
                <p className="text-xs text-ink-secondary">
                  An unexpected interface error occurred. Your saved character profiles on disk were not modified.
                </p>
              </div>
            </div>

            <div className="rounded border border-border-subtle bg-inset p-3 text-xs font-mono text-ink-secondary break-words">
              {this.state.errorMessage}
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => this.setState({ hasError: false, errorMessage: '' })}
                className="wow-btn-secondary text-xs font-bold"
              >
                Dismiss &amp; Retry
              </button>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="wow-btn-primary inline-flex items-center gap-1.5 text-xs font-bold"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reload Application
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
