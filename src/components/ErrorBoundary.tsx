import React from 'react';
import { AlertTriangle, RefreshCw, WifiOff } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
  isOffline: boolean;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
      isOffline: typeof navigator !== 'undefined' ? !navigator.onLine : false,
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    const raw = error?.message || 'An unexpected error occurred.';
    let friendly = raw;
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed.error === 'string') {
        friendly = parsed.error;
      }
    } catch {
      // Keep original message
    }
    return {
      hasError: true,
      errorMessage: friendly,
      isOffline: typeof navigator !== 'undefined' ? !navigator.onLine : false,
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error('Stepping Stone Academy UI Error:', error, info.componentStack);
  }

  handleReset = () => {
    this.setState({
      hasError: false,
      errorMessage: '',
      isOffline: typeof navigator !== 'undefined' ? !navigator.onLine : false,
    });
  };

  handleReload = () => {
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const isPermissionError = /permission|insufficient|unauthorized/i.test(this.state.errorMessage);

    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4 font-sans text-slate-800">
        <div className="max-w-md w-full bg-white rounded-2xl border border-slate-200 shadow-lg p-6 sm:p-8 text-center space-y-5">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center">
            {this.state.isOffline ? (
              <WifiOff className="w-7 h-7 text-amber-600" />
            ) : (
              <AlertTriangle className="w-7 h-7 text-amber-600" />
            )}
          </div>

          <div className="space-y-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-blue-800">
              Stepping Stone Academy
            </p>
            <h1 className="text-xl font-extrabold text-slate-900">
              {this.state.isOffline
                ? 'Internet Connection Lost'
                : isPermissionError
                  ? 'Access Permission Issue'
                  : 'Something Went Wrong'}
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              {this.state.isOffline
                ? 'Please check your mobile data or Wi-Fi connection and try again.'
                : isPermissionError
                  ? 'Your current account may not have permission to view this section. Please sign in with an authorized account or contact the Founder.'
                  : 'The app ran into an unexpected display error. Your school data in Firebase is safe.'}
            </p>
          </div>

          <div className="bg-slate-50 border border-slate-200 rounded-xl px-3.5 py-2.5 text-[11px] text-slate-500 break-words text-left">
            {this.state.errorMessage}
          </div>

          <div className="flex flex-col sm:flex-row gap-2.5">
            <button
              type="button"
              onClick={this.handleReset}
              className="flex-1 px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold rounded-xl transition"
            >
              Try Again
            </button>
            <button
              type="button"
              onClick={this.handleReload}
              className="flex-1 px-4 py-2.5 bg-blue-800 hover:bg-blue-900 text-white text-xs font-bold rounded-xl flex items-center justify-center gap-2 transition"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Reload App</span>
            </button>
          </div>
        </div>
      </div>
    );
  }
}
