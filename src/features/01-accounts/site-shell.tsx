import "server-only";
import type { Route } from "next";
import type { ReactNode } from "react";
import { AppShell, FormError, type NavigationItem } from "../../shared/ui";
import type { Role } from "./auth";
import { SignOutButton } from "./sign-out-button";
import { getViewer, type Viewer } from "./viewer";

const home: NavigationItem = { href: "/", label: "Home" };

const profile: NavigationItem = { href: "/profile", label: "My profile" };

const jobs: NavigationItem = { href: "/jobs", label: "Jobs" };

const memberNavigation: Readonly<Record<Role, readonly NavigationItem[]>> = {
  business: [
    home,
    { href: "/my-problems", label: "My problems" },
    jobs,
    profile,
  ],
  developer: [
    home,
    { href: "/problems", label: "Problems" },
    { href: "/applications", label: "My applications" },
    jobs,
    profile,
  ],
};

const navigation: Readonly<
  Record<Exclude<Viewer["state"], "member">, readonly NavigationItem[]>
> = {
  unconfigured: [home],
  unavailable: [home],
  visitor: [
    home,
    { href: "/sign-in", label: "Sign in" },
    { href: "/sign-up", label: "Sign up" },
  ],
  unfinished: [home, { href: "/finish-account", label: "Finish sign up" }],
};

const serviceMessages: Readonly<Partial<Record<Viewer["state"], string>>> = {
  unconfigured: "This site cannot use accounts yet.",
  unavailable:
    "We cannot connect to the account service. Wait a moment, then reload the page.",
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
      navigation={
        viewer.state === "member"
          ? memberNavigation[viewer.account.role]
          : navigation[viewer.state]
      }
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
