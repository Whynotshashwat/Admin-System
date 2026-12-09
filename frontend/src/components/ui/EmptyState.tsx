import * as React from "react";

export interface EmptyStateProps {
  title: string;
  description?: string;
  action?: React.ReactNode;
}

export const EmptyState = ({
  title,
  description,
  action,
}: EmptyStateProps) => (
  <div className="flex flex-col items-center justify-center py-16 text-center">
    <div className="w-16 h-16 rounded-lg bg-surface-muted flex items-center justify-center mb-4">
      <span className="text-2xl">📭</span>
    </div>
    <h3 className="text-lg font-medium text-fg">{title}</h3>
    {description && (
      <p className="mt-2 text-sm text-fg-subtle max-w-xs">{description}</p>
    )}
    {action && <div className="mt-6">{action}</div>}
  </div>
);
