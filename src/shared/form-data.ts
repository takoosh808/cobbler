export function formText(formData: FormData, name: string): string {
  const value = formData.get(name);
  return typeof value === "string" ? value.replaceAll("\r\n", "\n") : "";
}

export type Typed = Readonly<Partial<Record<string, string>>>;

export function typedText(
  formData: FormData,
  names: readonly string[],
): Typed {
  return Object.fromEntries(
    names
      .filter((name) => formData.has(name))
      .map((name) => [name, formText(formData, name)]),
  );
}
