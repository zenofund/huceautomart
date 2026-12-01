import type { ReactNode } from "react";
import { ArrowLeft, X } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogTitle,
  ResponsiveDialogClose,
} from "@/components/ui/responsive-dialog";

interface AppDialogProps {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  onBack?: () => void;
  children: ReactNode;
  footer?: ReactNode;
  size?: "sm" | "md" | "lg" | "xl";
}

const SIZE_MAP: Record<NonNullable<AppDialogProps["size"]>, string> = {
  sm: "max-w-sm",
  md: "max-w-md",
  lg: "max-w-xl",
  xl: "max-w-3xl",
};

/**
 * App-level dialog with the shared header/title/body/footer shell.
 * Delegates positioning to `ResponsiveDialog`: a centered dialog on desktop
 * and an immersive, drag-to-close bottom sheet on mobile.
 */
export function AppDialog({
  open,
  onClose,
  title,
  subtitle,
  onBack,
  children,
  footer,
  size = "md",
}: AppDialogProps) {
  return (
    <ResponsiveDialog open={open} onOpenChange={(v) => !v && onClose()}>
      <ResponsiveDialogContent
        className={cn("p-0 gap-0 overflow-hidden", SIZE_MAP[size])}
        hideCloseButton
        data-testid="app-dialog"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 pt-5 sm:px-6 sm:pt-6">
          {onBack ? (
            <button
              onClick={onBack}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-gray-700 hover:text-gray-900"
              data-testid="button-dialog-back"
            >
              <ArrowLeft className="h-4 w-4" />
              Back
            </button>
          ) : (
            <span />
          )}
          <ResponsiveDialogClose
            className="rounded-full p-1 text-gray-400 hover:bg-gray-100 hover:text-gray-600"
            aria-label="Close"
            data-testid="button-dialog-close"
          >
            <X className="h-5 w-5" />
          </ResponsiveDialogClose>
        </div>

        {/* Title */}
        <div className="px-5 pt-3 sm:px-6">
          <ResponsiveDialogTitle className="text-xl font-extrabold tracking-tight text-gray-900 sm:text-2xl">
            {title}
          </ResponsiveDialogTitle>
          {subtitle && <p className="mt-1 text-sm text-gray-500">{subtitle}</p>}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-6">{children}</div>

        {/* Footer */}
        {footer && (
          <div className="px-5 pt-2 pb-[calc(env(safe-area-inset-bottom)+1rem)] sm:px-6 sm:pb-6">
            {footer}
          </div>
        )}
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}
