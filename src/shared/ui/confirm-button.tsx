import { Button, type ButtonProps } from "./button";

export type ConfirmButtonProps = Omit<
  ButtonProps,
  "type" | "variant" | "children"
> & {
  readonly label: string;
  readonly question: string;
  readonly confirmLabel: string;
  readonly dismissLabel?: string;
};

export function ConfirmButton({
  label,
  question,
  confirmLabel,
  dismissLabel = "Cancel",
  ...attributes
}: ConfirmButtonProps) {
  return (
    <details className="confirm">
      <summary className="button button--secondary confirm__toggle">
        <span className="confirm__label">{label}</span>
        <span className="confirm__cancel">{dismissLabel}</span>
      </summary>
      <div className="confirm__panel">
        <p>{question}</p>
        <Button {...attributes} type="submit" variant="danger">
          {confirmLabel}
        </Button>
      </div>
    </details>
  );
}
