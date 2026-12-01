import * as React from "react"
import * as DialogPrimitive from "@radix-ui/react-dialog"
import { Drawer as DrawerPrimitive } from "vaul"
import { X } from "lucide-react"

import { cn } from "@/lib/utils"
import { useIsMobile } from "@/hooks/use-mobile"

/**
 * Breakpoint (px) below which the responsive dialog renders as a vaul
 * bottom sheet. Kept in sync with Tailwind's `sm:` (640px) so the CSS
 * breakpoint and the JS branch agree.
 */
const SHEET_BREAKPOINT = 640

const ResponsiveDialogContext = React.createContext<{ isMobile: boolean }>({
  isMobile: false,
})

function useResponsiveDialog() {
  return React.useContext(ResponsiveDialogContext)
}

interface ResponsiveDialogProps {
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  children?: React.ReactNode
  /** Scale + push the page behind the sheet on mobile (immersive). */
  shouldScaleBackground?: boolean
  /** Allow drag-to-close / overlay dismiss. Defaults to true. */
  dismissible?: boolean
}

/**
 * Single entry point for every modal in the app.
 *
 * - Desktop (>= 640px): Radix Dialog — centered, focus-trapped.
 * - Mobile  (< 640px): vaul Drawer — immersive, drag-to-close bottom sheet.
 *
 * The sub-components below expose the same surface as Radix's Dialog API so
 * call sites only need to swap the import path.
 */
function ResponsiveDialog({
  open,
  defaultOpen,
  onOpenChange,
  children,
  shouldScaleBackground = true,
  dismissible = true,
}: ResponsiveDialogProps) {
  const isMobile = useIsMobile(SHEET_BREAKPOINT)

  if (isMobile) {
    return (
      <ResponsiveDialogContext.Provider value={{ isMobile: true }}>
        <DrawerPrimitive.Root
          open={open}
          defaultOpen={defaultOpen}
          onOpenChange={onOpenChange}
          shouldScaleBackground={shouldScaleBackground}
          dismissible={dismissible}
        >
          {children}
        </DrawerPrimitive.Root>
      </ResponsiveDialogContext.Provider>
    )
  }

  return (
    <ResponsiveDialogContext.Provider value={{ isMobile: false }}>
      <DialogPrimitive.Root
        open={open}
        defaultOpen={defaultOpen}
        onOpenChange={onOpenChange}
      >
        {children}
      </DialogPrimitive.Root>
    </ResponsiveDialogContext.Provider>
  )
}

const ResponsiveDialogTrigger = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Trigger>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Trigger>
>((props, ref) => {
  const { isMobile } = useResponsiveDialog()
  if (isMobile) return <DrawerPrimitive.Trigger ref={ref} {...props} />
  return <DialogPrimitive.Trigger ref={ref} {...props} />
})
ResponsiveDialogTrigger.displayName = "ResponsiveDialogTrigger"

const ResponsiveDialogClose = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Close>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Close>
>((props, ref) => {
  const { isMobile } = useResponsiveDialog()
  if (isMobile) return <DrawerPrimitive.Close ref={ref} {...props} />
  return <DialogPrimitive.Close ref={ref} {...props} />
})
ResponsiveDialogClose.displayName = "ResponsiveDialogClose"

const ResponsiveDialogTitle = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Title>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Title>
>(({ className, ...props }, ref) => {
  const { isMobile } = useResponsiveDialog()
  const Comp = isMobile ? DrawerPrimitive.Title : DialogPrimitive.Title
  return (
    <Comp
      ref={ref}
      className={cn("text-lg font-semibold leading-none tracking-tight", className)}
      {...props}
    />
  )
})
ResponsiveDialogTitle.displayName = "ResponsiveDialogTitle"

const ResponsiveDialogDescription = React.forwardRef<
  React.ElementRef<typeof DialogPrimitive.Description>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Description>
>(({ className, ...props }, ref) => {
  const { isMobile } = useResponsiveDialog()
  const Comp = isMobile ? DrawerPrimitive.Description : DialogPrimitive.Description
  return (
    <Comp
      ref={ref}
      className={cn("text-sm text-muted-foreground", className)}
      {...props}
    />
  )
})
ResponsiveDialogDescription.displayName = "ResponsiveDialogDescription"

const ResponsiveDialogHeader = ({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) => (
  <div
    className={cn("flex flex-col space-y-1.5 text-center sm:text-left", className)}
    {...props}
  />
)
ResponsiveDialogHeader.displayName = "ResponsiveDialogHeader"

const ResponsiveDialogFooter = ({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) => (
  <div
    className={cn(
      "flex flex-col-reverse sm:flex-row sm:justify-end sm:space-x-2",
      className,
    )}
    {...props}
  />
)
ResponsiveDialogFooter.displayName = "ResponsiveDialogFooter"

interface ResponsiveDialogContentProps
  extends React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content> {
  hideCloseButton?: boolean
}

/**
 * Renders the same `children` in either a centered desktop dialog or a
 * drag-to-close mobile bottom sheet. Callers keep passing their surface
 * classes (padding, max-width, radius) — they are merged onto both variants.
 */
const ResponsiveDialogContent = React.forwardRef<
  HTMLDivElement,
  ResponsiveDialogContentProps
>(({ className, children, hideCloseButton, ...props }, ref) => {
  const { isMobile } = useResponsiveDialog()

  if (isMobile) {
    return (
      <DrawerPrimitive.Portal>
        <DrawerPrimitive.Overlay className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px]" />
        <DrawerPrimitive.Content
          ref={ref}
          className={cn(
            // Immersive bottom sheet chrome
            "fixed inset-x-0 bottom-0 z-50 mt-0 flex max-h-[92dvh] w-full flex-col overflow-y-auto overscroll-contain rounded-t-2xl border-t border-border bg-background outline-none",
            // Default inner spacing (overridable by caller `p-0` etc.)
            "px-4 pt-6 pb-[calc(env(safe-area-inset-bottom)+1rem)]",
            className,
            // Sheets are always full-bleed on mobile regardless of the
            // desktop max-width / fixed width the caller passed.
            "!max-w-none !w-full",
          )}
          {...(props as React.ComponentPropsWithoutRef<"div">)}
        >
          {/* Drag handle (pinned so it never scrolls away) */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-2.5 flex justify-center"
          >
            <div className="h-1.5 w-10 rounded-full bg-gray-300" />
          </div>

          {children}

          {!hideCloseButton && (
            <DrawerPrimitive.Close className="absolute right-4 top-4 rounded-full p-1 text-muted-foreground opacity-70 transition-opacity hover:bg-muted hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-ring disabled:pointer-events-none">
              <X className="h-4 w-4" />
              <span className="sr-only">Close</span>
            </DrawerPrimitive.Close>
          )}
        </DrawerPrimitive.Content>
      </DrawerPrimitive.Portal>
    )
  }

  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-black/40 backdrop-blur-[2px] data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0" />
      <DialogPrimitive.Content
        ref={ref}
        className={cn(
          "fixed left-1/2 top-1/2 z-50 grid max-h-[calc(100dvh-2rem)] w-full max-w-lg -translate-x-1/2 -translate-y-1/2 gap-4 overflow-y-auto rounded-lg border bg-background p-6 shadow-lg duration-200 data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95",
          className,
        )}
        {...props}
      >
        {children}
        {!hideCloseButton && (
          <DialogPrimitive.Close className="absolute right-4 top-4 rounded-sm opacity-70 ring-offset-background transition-opacity hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 disabled:pointer-events-none">
            <X className="h-4 w-4" />
            <span className="sr-only">Close</span>
          </DialogPrimitive.Close>
        )}
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  )
})
ResponsiveDialogContent.displayName = "ResponsiveDialogContent"

export {
  ResponsiveDialog,
  ResponsiveDialogTrigger,
  ResponsiveDialogClose,
  ResponsiveDialogContent,
  ResponsiveDialogHeader,
  ResponsiveDialogFooter,
  ResponsiveDialogTitle,
  ResponsiveDialogDescription,
}
