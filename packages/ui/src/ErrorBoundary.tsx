import { Component, type ErrorInfo, type ReactNode } from "react";
import { reportError } from "@courtflex/api";

type Props = {
  children: ReactNode;
  /** Shown instead of the default fallback when a render error is caught. */
  fallback?: (error: Error, reset: () => void) => ReactNode;
};

type State = { error: Error | null };

/**
 * Top-level React error boundary. Renders a recoverable fallback instead of
 * a blank page when a render error escapes, and forwards the error to the
 * backend error store so it shows up in the sysadmin panel with an ID.
 */
export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    reportError({
      message: error.message || "React render error",
      exception_class: error.name,
      stack: [error.stack, info.componentStack].filter(Boolean).join("\n--- component stack ---\n"),
      level: "critical",
      context: { boundary: "react" },
    });
  }

  reset = (): void => {
    this.setState({ error: null });
  };

  render() {
    const { error } = this.state;
    if (!error) return this.props.children;
    if (this.props.fallback) return this.props.fallback(error, this.reset);

    return (
      <div role="alert" className="grid min-h-dvh place-items-center p-6 text-center">
        <div className="max-w-md space-y-3">
          <h1 className="text-lg font-semibold">Something went wrong</h1>
          <p className="text-sm opacity-70">
            The page hit an unexpected error. Your data is safe — try again, or reload the app.
          </p>
          <p className="truncate text-xs opacity-50" title={error.message}>
            {error.message}
          </p>
          <div className="flex justify-center gap-2 pt-1">
            <button type="button" onClick={this.reset} className="rounded-lg border px-3 py-1.5 text-sm">
              Try again
            </button>
            <button
              type="button"
              onClick={() => location.reload()}
              className="rounded-lg border px-3 py-1.5 text-sm"
            >
              Reload
            </button>
          </div>
        </div>
      </div>
    );
  }
}
