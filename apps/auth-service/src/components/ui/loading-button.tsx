import { type ButtonHTMLAttributes, forwardRef } from "react";

export interface LoadingButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** Shows a spinner, disables the button, and blocks double submits. */
  loading?: boolean;
}

/**
 * Reference component for the ownauth registry.
 *
 * Deliberately dependency-free: no shadcn Button, no cn() helper. It proves the
 * publish-and-install loop end to end before the auth components land in M1.
 */
export const LoadingButton = forwardRef<HTMLButtonElement, LoadingButtonProps>(
  function LoadingButton({ loading = false, disabled, children, className, ...props }, ref) {
    return (
      <button
        ref={ref}
        type="button"
        aria-busy={loading}
        disabled={disabled || loading}
        className={[
          "inline-flex h-9 items-center justify-center gap-2 rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground",
          "transition-colors hover:opacity-90 disabled:pointer-events-none disabled:opacity-50",
          className,
        ]
          .filter(Boolean)
          .join(" ")}
        {...props}
      >
        {loading ? (
          <span
            aria-hidden="true"
            className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent"
          />
        ) : null}
        {children}
      </button>
    );
  },
);
