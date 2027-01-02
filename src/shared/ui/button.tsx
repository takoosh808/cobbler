import type { ComponentPropsWithoutRef } from "react";

export type ButtonProps = Omit<
  ComponentPropsWithoutRef<"button">,
  "className"
> & {
  readonly variant?: "primary" | "secondary" | "danger";
  readonly pending?: boolean;
};

export function Button({
  variant = "primary",
  pending = false,
  disabled = false,
  onClick,
  children,
  ...attributes
}: ButtonProps) {
  return (
    <button
      {...attributes}
      className={`button button--${variant}`}
      disabled={disabled}
      aria-disabled={pending || undefined}
      aria-busy={pending}
      onClick={
        pending
          ? (event) => {
              event.preventDefault();
            }
          : onClick
      }
    >
      {pending ? "Please wait…" : children}
    </button>
  );
}
