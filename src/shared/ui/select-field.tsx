import type { ComponentPropsWithoutRef } from "react";
import { describeField, type FieldProps } from "./field";

export interface SelectOption {
  readonly value: string;
  readonly label: string;
}

export type SelectFieldProps = Omit<
  ComponentPropsWithoutRef<"select">,
  | "id"
  | "name"
  | "className"
  | "children"
  | "aria-invalid"
  | "aria-describedby"
> &
  FieldProps & {
    readonly options: readonly SelectOption[];
    readonly placeholder?: string;
  };

export function SelectField({
  name,
  label,
  id,
  hint,
  errors,
  options,
  placeholder,
  ...attributes
}: SelectFieldProps) {
  const field = describeField({ name, id, hint, errors });
  return (
    <div className="field">
      <label className="field__label" htmlFor={field.control.id}>
        {label}
      </label>
      {field.hint}
      <select
        key={String(attributes.defaultValue)}
        {...attributes}
        {...field.control}
        className="field__control"
      >
        {placeholder === undefined ? null : (
          <option value="">{placeholder}</option>
        )}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      {field.error}
    </div>
  );
}
