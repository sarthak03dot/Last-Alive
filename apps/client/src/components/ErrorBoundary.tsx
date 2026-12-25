import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'An unexpected rendering error occurred.' };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('ErrorBoundary caught error:', error, info);
  }

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="flex h-screen w-screen flex-col items-center justify-center bg-slate-950 p-6 text-center text-white">
          <h1 className="font-display text-3xl font-bold text-rose-400">Display Error</h1>
          <p className="mt-3 max-w-md text-sm text-slate-300">
            {this.state.message}
          </p>
          <p className="mt-2 text-xs text-slate-400">
            Please ensure WebGL is enabled in your browser and try reloading.
          </p>
          <button
            onClick={() => window.location.reload()}
            className="mt-6 rounded-xl bg-amber-500 px-6 py-2.5 text-sm font-semibold text-slate-950 hover:bg-amber-400"
          >
            Reload Game
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
