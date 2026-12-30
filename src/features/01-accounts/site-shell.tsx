import "server-only";
import type { Route } from "next";
import type { ReactNode } from "react";
import { AppShell, FormError, type NavigationItem } from "../../shared/ui";
import { SignOutButton } from "./sign-out-button";
import { getViewer, type Viewer } from "./viewer";

const home: NavigationItem = { href: "/", label: "Home" };

const navigation: Readonly<
  Record<Viewer["state"], readonly NavigationItem[]>
> = {
  unconfigured: [home],
  unavailable: [home],
  visitor: [
    home,
    { href: "/sign-in", label: "Sign in" },
    { href: "/sign-up", label: "Sign up" },
  ],
  unfinished: [home, { href: "/finish-account", label: "Finish sign up" }],
  member: [home, { href: "/profile", label: "My profile" }],
};

const serviceMessages: Readonly<Partial<Record<Viewer["state"], string>>> = {
  unconfigured: "Accounts are not set up on this site yet.",
  unavailable:
    "We cannot reach the account service. Reload the page in a moment.",
};

export async function SiteShell({
  currentPath,
  children,
}: {
  readonly currentPath?: Route;
  readonly children?: ReactNode;
}) {
  const viewer = await getViewer();
  return (
    <AppShell
      navigation={navigation[viewer.state]}
      currentPath={currentPath}
      actions={
        viewer.state === "member" || viewer.state === "unfinished" ? (
          <SignOutButton />
        ) : null
      }
    >
      {children}
      <FormError message={serviceMessages[viewer.state]} />
    </AppShell>
  );
}
