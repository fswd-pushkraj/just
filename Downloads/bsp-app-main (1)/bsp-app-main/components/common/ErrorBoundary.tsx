import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  errorStack?: string;
}

class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  public declare props: Readonly<{ children: React.ReactNode }>;
  public declare setState: (
    state:
      | ErrorBoundaryState
      | Partial<ErrorBoundaryState>
      | ((prevState: Readonly<ErrorBoundaryState>) => ErrorBoundaryState | Partial<ErrorBoundaryState> | null),
    callback?: () => void
  ) => void;
  public state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
    errorStack: undefined,
  };

  constructor(props: { children: React.ReactNode }) {
    super(props);
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'An unexpected interface error occurred.',
      errorStack: error?.stack,
    };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo): void {
    console.error('Application ErrorBoundary caught error:', error, errorInfo);
  }

  handleReload = () => {
    window.location.reload();
  };

  handleRecover = () => {
    this.setState({ hasError: false, errorMessage: '', errorStack: undefined });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div
          className="min-h-screen bg-slate-100 flex items-center justify-center p-4"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="boundary-error-title"
        >
          <div className="bg-white border border-slate-200 rounded-2xl shadow-xl max-w-lg w-full overflow-hidden">
            <div className="px-6 py-4 bg-slate-900 text-white border-b border-slate-800 flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-500/20 text-rose-400 flex items-center justify-center shrink-0" aria-hidden="true">
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                </svg>
              </div>
              <div>
                <h2 id="boundary-error-title" className="text-base font-bold text-white">
                  Application Display Error
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  A component failed to render properly
                </p>
              </div>
            </div>

            <div className="p-6 space-y-4">
              <p className="text-sm text-slate-700 leading-relaxed">
                {this.state.errorMessage}
              </p>

              {this.state.errorStack && (
                <details className="text-xs text-slate-600">
                  <summary className="cursor-pointer font-semibold text-slate-700 hover:text-slate-900">
                    Technical Stack Trace
                  </summary>
                  <pre className="mt-2 p-3 rounded-lg bg-slate-900 text-slate-200 font-mono overflow-x-auto max-h-40 whitespace-pre-wrap break-words">
                    {this.state.errorStack}
                  </pre>
                </details>
              )}
            </div>

            <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={this.handleRecover}
                className="min-h-[40px] px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Try Again
              </button>
              <button
                type="button"
                onClick={this.handleReload}
                className="min-h-[40px] px-5 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Reload App
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
