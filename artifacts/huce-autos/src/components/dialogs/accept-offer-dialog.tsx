import { ChevronLeft, Loader2 } from "lucide-react";
import {
  ResponsiveDialog,
  ResponsiveDialogContent,
  ResponsiveDialogTitle,
  ResponsiveDialogDescription,
} from "@/components/ui/responsive-dialog";

export interface AcceptOfferDialogProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  submitting?: boolean;
  /** The amount being accepted (already in Naira, no conversion). */
  amount: number;
}

function formatNaira(amount: number): string {
  return `\u20A6${amount.toLocaleString("en-NG", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

/**
 * Accept Offer dialog. Matches reference: Back link, title, description,
 * read-only Price showing the offer amount, then "Proceed" + "Cancel" buttons
 * side-by-side full-width.
 */
export function AcceptOfferDialog({
  open,
  onClose,
  onConfirm,
  submitting = false,
  amount,
}: AcceptOfferDialogProps) {
  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={(v) => !v && onClose()}
      dismissible={!submitting}
    >
      <ResponsiveDialogContent
        className="max-w-lg p-0 gap-0 overflow-hidden"
        hideCloseButton
        data-testid="accept-offer-dialog"
      >
        <div className="p-6 sm:p-7">
          <button
            onClick={onClose}
            disabled={submitting}
            className="inline-flex items-center gap-1 text-sm font-medium text-gray-600 hover:text-gray-900 mb-4 disabled:opacity-50"
            data-testid="button-accept-back"
          >
            <ChevronLeft className="h-4 w-4" />
            Back
          </button>

          <ResponsiveDialogTitle className="text-lg sm:text-xl font-extrabold text-gray-900 tracking-tight">
            Accept Offer
          </ResponsiveDialogTitle>
          <ResponsiveDialogDescription className="mt-2 text-sm text-gray-500 leading-relaxed">
            By accepting this offer, you agree that the terms meet your
            expectations, and the buyer will be notified to proceed with payment.
          </ResponsiveDialogDescription>

          <div className="mt-5">
            <label className="block text-xs font-semibold text-gray-700 mb-1.5">
              Price
            </label>
            <input
              type="text"
              value={formatNaira(amount)}
              readOnly
              className="w-full rounded-lg border border-gray-200 bg-gray-100 px-4 py-3 text-sm text-gray-700 cursor-not-allowed"
              data-testid="input-accept-price"
            />
          </div>

          <div className="mt-6 grid grid-cols-2 gap-3">
            <button
              onClick={onConfirm}
              disabled={submitting}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-4 py-3 text-sm font-semibold text-white hover:bg-primary/90 disabled:opacity-60 transition-colors"
              data-testid="button-confirm-accept"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              Proceed
            </button>
            <button
              onClick={onClose}
              disabled={submitting}
              className="rounded-lg bg-[#F5C0AE] px-4 py-3 text-sm font-semibold text-white hover:bg-[#EFB099] disabled:opacity-60 transition-colors"
              data-testid="button-cancel-accept"
            >
              Cancel
            </button>
          </div>
        </div>
      </ResponsiveDialogContent>
    </ResponsiveDialog>
  );
}
