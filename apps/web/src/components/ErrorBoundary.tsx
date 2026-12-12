import React, { Component, ErrorInfo, ReactNode } from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  errorInfo: string | null;
}

interface ErrorBoundaryProps {
  children: ReactNode;
  fallback?: ReactNode;
}

/**
 * React error boundary that catches rendering errors in the CLIPVERSE app.
 *
 * Shows a friendly error screen with "Try again" and "Return to sign in" actions,
 * app version and build commit, and safe diagnostics only (no secrets or tokens).
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, errorMessage: '', errorInfo: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message ?? 'An unexpected error occurred.',
      errorInfo: null,
    };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    // Log only safe diagnostic information — never secrets, tokens, or raw errors.
    this.setState({
      errorInfo: errorInfo.componentStack ?? null,
    });

    const safeMessage = error?.message?.toLowerCase().includes('supabase')
      ? 'CLIPVERSE could not reach your Supabase project. Check your connection and credentials.'
      : error?.message ?? 'An unexpected error occurred.';

    console.error(
      '[CLIPVERSE ErrorBoundary] Caught rendering error:',
      safeMessage,
      '| Component stack:',
      errorInfo.componentStack,
    );
  }

  resetError = () => {
    this.setState({ hasError: false, errorMessage: '', errorInfo: null });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex flex-col h-full items-center justify-center bg-bg-primary p-6 safe-top safe-bottom">
          {/* Error icon */}
          <div className="w-20 h-20 rounded-3xl bg-status-error/10 border border-status-error/20 flex items-center justify-center mb-6">
            <svg
              className="w-10 h-10 text-status-error"
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0Z"
              />
            </svg>
          </div>

          <h1 className="text-2xl font-bold text-text-primary mb-2 text-center">
            CLIPVERSE encountered an unexpected error.
          </h1>

          <p className="text-text-secondary text-sm text-center max-w-sm leading-relaxed mb-6">
            Your account data is stored in your Supabase project. Try again or return
            to the sign-in screen.
          </p>

          <div className="flex gap-3 justify-center mb-8">
            <button
              onClick={this.resetError}
              className="btn-primary px-6 py-3 text-base"
            >
              Try again
            </button>
            <button
              onClick={() => window.location.href = '/'}
              className="btn-secondary px-6 py-3 text-base"
            >
              Return to sign in
            </button>
          </div>

          <div className="rounded-xl border border-border-default bg-bg-secondary p-4 text-xs text-text-muted max-w-sm">
            <p className="mb-2 font-semibold uppercase tracking-wider">App info</p>
            <p className="mb-1">
              Version: <span className="text-text-primary">{typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '0.0.0'}</span>
            </p>
            <p className="mb-0">
              Build commit: <span className="text-text-primary">{typeof __BUILD_COMMIT__ !== 'undefined' ? __BUILD_COMMIT__ : 'dev'}</span>
            </p>
          </div>

          <p className="text-text-muted text-xs text-center mt-6 max-w-sm leading-relaxed">
            If this continues, contact support and include the app version shown above.
          </p>
        </div>
      );
    }

    return this.props.children;
  }
}

/**
 * Wrapper that renders children inside an error boundary. If no custom fallback
 * is provided, uses the default ErrorBoundary UI.
 */
export function withErrorBoundary({ children, fallback }: { children: ReactNode; fallback?: ReactNode }): ReactNode {
  return (
    <ErrorBoundary fallback={fallback}>
      {children}
    </ErrorBoundary>
  );
}