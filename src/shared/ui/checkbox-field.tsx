import type { ComponentPropsWithoutRef } from "react";
import { describeField, type FieldProps } from "./field";

export type CheckboxFieldProps = Omit<
  ComponentPropsWithoutRef<"input">,
  | "id"
  | "name"
  | "type"
  | "className"
  | "aria-invalid"
  | "aria-describedby"
> &
  FieldProps;

export function CheckboxField({
  name,
  label,
  id,
  hint,
  errors,
  ...attributes
}: CheckboxFieldProps) {
  const field = describeField({ name, id, hint, errors });
  return (
    <div className="field">
      <label className="checkbox">
        <input
          {...attributes}
          {...field.control}
          type="checkbox"
          className="checkbox__control"
        />
        <span>{label}</span>
      </label>
      {field.hint}
      {field.error}
    </div>
  );
}
