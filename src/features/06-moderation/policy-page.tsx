import "server-only";
import type { ReactNode } from "react";
import { SiteShell } from "../01-accounts";

export interface PolicySection {
  readonly heading: string;
  readonly items: readonly ReactNode[];
}

export function PolicyPage({
  title,
  currentPath,
  sections,
}: {
  readonly title: string;
  readonly currentPath: "/terms" | "/privacy";
  readonly sections: readonly PolicySection[];
}) {
  return (
    <SiteShell currentPath={currentPath}>
      <h1>{title}</h1>
      <p className="notice notice--draft">
        Draft. The site owner must review this page before the launch.
      </p>
      {sections.map((section, index) => (
        <section key={section.heading} className="policy">
          <h2 id={`section-${String(index)}`}>{section.heading}</h2>
          <ul aria-labelledby={`section-${String(index)}`}>
            {section.items.map((item, position) => (
              <li key={position}>{item}</li>
            ))}
          </ul>
        </section>
      ))}
    </SiteShell>
  );
}
