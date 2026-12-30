import type { ComponentPropsWithoutRef } from "react";
import { describeField, type FieldProps } from "./field";

type ManagedAttribute =
  | "id"
  | "name"
  | "className"
  | "aria-invalid"
  | "aria-describedby";

export type TextFieldProps = Omit<
  ComponentPropsWithoutRef<"input">,
  ManagedAttribute
> &
  FieldProps;

export type TextAreaFieldProps = Omit<
  ComponentPropsWithoutRef<"textarea">,
  ManagedAttribute
> &
  FieldProps;

export function TextField({
  name,
  label,
  id,
  hint,
  errors,
  ...attributes
}: TextFieldProps) {
  const field = describeField({ name, id, hint, errors });
  return (
    <div className="field">
      <label className="field__label" htmlFor={field.control.id}>
        {label}
      </label>
      {field.hint}
      <input {...attributes} {...field.control} className="field__control" />
      {field.error}
    </div>
  );
}

export function TextAreaField({
  name,
  label,
  id,
  hint,
  errors,
  ...attributes
}: TextAreaFieldProps) {
  const field = describeField({ name, id, hint, errors });
  return (
    <div className="field">
      <label className="field__label" htmlFor={field.control.id}>
        {label}
      </label>
      {field.hint}
      <textarea {...attributes} {...field.control} className="field__control" />
      {field.error}
    </div>
  );
}
