import type { Route } from "next";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";

export interface NavigationItem {
  readonly href: Route;
  readonly label: string;
}

export interface AppShellProps {
  readonly navigation: readonly NavigationItem[];
  readonly currentPath?: Route | undefined;
  readonly actions?: ReactNode;
  readonly layout?: "column" | "home";
  readonly children: ReactNode;
}

const mainId = "main-content";

const policies: readonly NavigationItem[] = [
  { href: "/terms", label: "Terms" },
  { href: "/privacy", label: "Privacy" },
];

export function AppShell({
  navigation,
  currentPath,
  actions,
  layout = "column",
  children,
}: AppShellProps) {
  return (
    <>
      <a className="skip-link" href={`#${mainId}`}>
        Skip to content
      </a>
      <header className="shell-header">
        <Link className="shell-brand" href="/">
          <Image
            src="/brand/mark.webp"
            width={61}
            height={64}
            alt=""
            unoptimized
          />
          vend/r
        </Link>
        <div className="shell-menu">
          <nav className="shell-nav" aria-label="Main">
            <ul>
              {navigation.map((item) => (
                <li key={item.href}>
                  <Link
                    className="shell-link"
                    href={item.href}
                    aria-current={
                      item.href === currentPath ? "page" : undefined
                    }
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
          {actions}
        </div>
      </header>
      <main id={mainId} className={`page page--${layout}`} tabIndex={-1}>
        {children}
      </main>
      <footer className="shell-footer">
        <p className="shell-footer__slogan">
          a neighbor in need, is a friend indeed
        </p>
        <nav aria-label="Policies">
          <ul>
            {policies.map((item) => (
              <li key={item.href}>
                <Link
                  className="shell-link"
                  href={item.href}
                  aria-current={
                    item.href === currentPath ? "page" : undefined
                  }
                >
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </footer>
    </>
  );
}
