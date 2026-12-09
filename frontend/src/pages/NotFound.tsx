import { Link } from "react-router-dom";
import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";

export const NotFound = () => (
  <div className="flex min-h-screen items-center justify-center bg-surface px-4">
    <Card className="w-full max-w-md shadow-lg text-center">
      <div className="p-8">
        <div className="flex justify-center mb-4">
          <AlertTriangle className="h-12 w-12 text-state-warning" />
        </div>
        <h1 className="text-6xl font-bold serif text-fg">404</h1>
        <h2 className="mt-2 text-lg font-medium text-fg">
          Page not found
        </h2>
        <p className="mt-2 text-fg-subtle">
          The page you are looking for does not exist.
        </p>
        <div className="mt-6 flex justify-center">
          <Button asChild className="w-auto">
            <Link to="/dashboard">Return to dashboard</Link>
          </Button>
        </div>
      </div>
    </Card>
  </div>
);

export default NotFound;
