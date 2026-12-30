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
  children,
  ...attributes
}: ButtonProps) {
  return (
    <button
      {...attributes}
      className={`button button--${variant}`}
      disabled={disabled || pending}
      aria-busy={pending}
    >
      {pending ? "Please wait…" : children}
    </button>
  );
}
