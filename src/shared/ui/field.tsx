export interface FieldProps {
  readonly name: string;
  readonly label: string;
  readonly id?: string | undefined;
  readonly hint?: string | undefined;
  readonly errors?: readonly string[] | undefined;
}

export function describeField({
  name,
  id = name,
  hint,
  errors = [],
}: Omit<FieldProps, "label">) {
  const hintId = hint === undefined ? undefined : `${id}-hint`;
  const errorId = errors.length === 0 ? undefined : `${id}-error`;
  const describedBy = [hintId, errorId].filter(Boolean).join(" ");
  return {
    hint: hintId && (
      <p className="field__hint" id={hintId}>
        {hint}
      </p>
    ),
    error: errorId && (
      <div className="field__error" id={errorId}>
        {errors.map((error) => (
          <p key={error}>{error}</p>
        ))}
      </div>
    ),
    control: {
      id,
      name,
      "aria-invalid": errorId !== undefined,
      "aria-describedby": describedBy === "" ? undefined : describedBy,
    },
  };
}
