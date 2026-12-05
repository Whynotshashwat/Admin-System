import * as React from "react";

import { cn } from "@/lib/utils";
import { Button } from "./Button";

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
}

export const Modal = ({
  isOpen,
  onClose,
  title,
  children,
}: ModalProps) => {
  if (!isOpen) return null;

  return (
    <>
      <div
        className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        className="fixed inset-0 z-50 flex items-center justify-center p-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div
          className={cn(
            "w-full max-w-2xl rounded-lg border border-slate-200 bg-white shadow-lg p-6",
            title ? "max-w-lg" : "max-w-md"
          )}
          role="dialog"
          aria-modal="true"
          aria-label={title || "Dialog"}
        >
          {title && (
            <div className="flex items-start gap-3 mb-4">
              <h3 className="text-lg font-semibold serif text-slate-900">
                {title}
              </h3>
            </div>
          )}
          <div className="space-y-4">{children}</div>
          <div className="mt-6 flex justify-end gap-2">
            <Button variant="outline" onClick={onClose}>
              Cancel
            </Button>
          </div>
        </div>
      </div>
    </>
  );
};

Modal.displayName = "Modal";
