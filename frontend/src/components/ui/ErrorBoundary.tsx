import * as React from "react";
import { AlertTriangle, RefreshCw } from "lucide-react";
import { Button } from "./Button";
import { Card } from "./Card";
import { Alert } from "./Alert";

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

interface ErrorBoundaryProps {
  children: React.ReactNode;
  fallback?: React.ComponentType<{ error: Error; resetError: () => void }>;
}

class ErrorBoundary extends React.Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error("ErrorBoundary caught:", error, errorInfo);
  }

  resetError = () => {
    this.setState({ hasError: false, error: null });
  };

  render() {
    if (this.state.hasError) {
      const FallbackComponent = this.props.fallback || DefaultErrorFallback;
      return (
        <FallbackComponent
          error={this.state.error!}
          resetError={this.resetError}
        />
      );
    }
    return this.props.children;
  }
}

function DefaultErrorFallback({
  error,
  resetError,
}: {
  error: Error;
  resetError: () => void;
}) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
      <Card padded={false} className="w-full max-w-md shadow-lg">
        <div className="p-8">
          <div className="flex items-center gap-2 mb-4">
            <AlertTriangle className="h-6 w-6 text-danger-500" />
            <h2 className="text-xl font-semibold serif text-slate-900">
              Something went wrong
            </h2>
          </div>
          <Alert variant="danger" title="Error">
            {error.message || "An unexpected error occurred"}
          </Alert>
          <div className="mt-6 flex gap-2">
            <Button onClick={resetError}>Try again</Button>
            <Button
              variant="outline"
              onClick={() => {
                window.location.href = "/login";
              }}
            >
              Go to login
            </Button>
          </div>
          <div className="mt-4 text-xs text-slate-500">
            {error.stack?.split("\n").slice(0, 3).join("\n") || ""}
          </div>
        </div>
      </Card>
    </div>
  );
}

export { ErrorBoundary };
