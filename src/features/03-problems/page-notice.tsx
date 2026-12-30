import "server-only";
import type { Route } from "next";
import Link from "next/link";
import { Card } from "../../shared/ui";
import { SiteShell } from "../01-accounts";

export function PageNotice<Path extends string>({
  title,
  message,
  currentPath,
  link,
}: {
  readonly title: string;
  readonly message: string;
  readonly currentPath?: Route | undefined;
  readonly link?: { readonly href: Route<Path>; readonly label: string };
}) {
  return (
    <SiteShell {...(currentPath && { currentPath })}>
      <Card title={title} titleAs="h1">
        <p>{message}</p>
        {link ? (
          <p>
            <Link className="text-link" href={link.href}>
              {link.label}
            </Link>
          </p>
        ) : null}
      </Card>
    </SiteShell>
  );
}
