import { Button, type ButtonProps } from "./button";

export type ConfirmButtonProps = Omit<
  ButtonProps,
  "type" | "variant" | "children"
> & {
  readonly label: string;
  readonly question: string;
  readonly confirmLabel: string;
};

export function ConfirmButton({
  label,
  question,
  confirmLabel,
  ...attributes
}: ConfirmButtonProps) {
  return (
    <details className="confirm">
      <summary className="button button--secondary confirm__toggle">
        <span className="confirm__label">{label}</span>
        <span className="confirm__cancel">Cancel</span>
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
