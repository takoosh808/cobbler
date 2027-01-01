import "server-only";
import type { Route } from "next";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AppShell, Card } from "../../shared/ui";
import type { Role } from "./auth";
import { readCaptchaSiteKey } from "./captcha";
import { SignInForm } from "./sign-in-form";
import { SignUpForm } from "./sign-up-form";
import { SiteShell } from "./site-shell";
import { getViewer, type Viewer } from "./viewer";

interface HomeAction {
  readonly href: Route;
  readonly label: string;
}

type HomeActions = readonly [HomeAction, HomeAction];

const myJobs: HomeAction = { href: "/jobs", label: "My jobs" };

const memberActions: Readonly<Record<Role, HomeActions>> = {
  business: [{ href: "/problems/new", label: "I need help" }, myJobs],
  developer: [{ href: "/problems", label: "I can help" }, myJobs],
};

function entryPair(href: Route): HomeActions {
  return [
    { href, label: "I need help" },
    { href, label: "I can help" },
  ];
}

const entryActions: Readonly<
  Record<Exclude<Viewer["state"], "member">, HomeActions>
> = {
  unconfigured: entryPair("/sign-up"),
  unavailable: entryPair("/sign-up"),
  visitor: entryPair("/sign-up"),
  unfinished: entryPair("/finish-account"),
};

export async function HomeScreen() {
  const viewer = await getViewer();
  const [first, second] =
    viewer.state === "member"
      ? memberActions[viewer.account.role]
      : entryActions[viewer.state];
  return (
    <SiteShell currentPath="/" layout="home">
      <section className="porch">
        <Image
          className="porch__lantern"
          src="/brand/lantern.webp"
          width={1068}
          height={1125}
          sizes="(max-width: 48rem) 200px, 45vw"
          alt="A paper lantern, painted in brush ink"
          preload
        />
        <div className="porch__words">
          <h1 className="slogan">
            <span>a neighbor</span> <span>in need,</span>{" "}
            <span>is a friend</span> <span>indeed</span>
          </h1>
          <p className="porch__welcome">Come in. Tell us what broke.</p>
          <div className="actions porch__actions">
            <Link className="button button--primary" href={first.href}>
              {first.label}
            </Link>
            <Link className="button button--secondary" href={second.href}>
              {second.label}
            </Link>
          </div>
        </div>
      </section>
      <p className="porch__after">
        You run a cart, a stand or a shop, and something on a screen stopped
        working. A developer can fix it for a price that you set. You pay when it
        works.
      </p>
    </SiteShell>
  );
}

export async function SignUpScreen() {
  const viewer = await getViewer();
  if (viewer.state === "member") {
    redirect("/profile");
  }
  if (viewer.state === "unfinished") {
    redirect("/finish-account");
  }
  const siteKey = readCaptchaSiteKey();
  return (
    <SiteShell currentPath="/sign-up">
      {viewer.state === "visitor" && siteKey !== null ? (
        <SignUpForm siteKey={siteKey} />
      ) : (
        <Card title="Sign up" titleAs="h1">
          <p>Sign up is not available now.</p>
        </Card>
      )}
    </SiteShell>
  );
}

export async function SignInScreen() {
  const viewer = await getViewer();
  if (viewer.state === "member") {
    redirect("/profile");
  }
  if (viewer.state === "unfinished") {
    redirect("/finish-account");
  }
  const siteKey = readCaptchaSiteKey();
  return (
    <SiteShell currentPath="/sign-in">
      {viewer.state === "visitor" && siteKey !== null ? (
        <SignInForm siteKey={siteKey} />
      ) : (
        <Card title="Sign in" titleAs="h1">
          <p>Sign in is not available now.</p>
        </Card>
      )}
    </SiteShell>
  );
}

export function NotFoundScreen() {
  return (
    <AppShell navigation={[{ href: "/", label: "Home" }]} actions={null}>
      <Card title="Not found" titleAs="h1">
        <p>That page does not exist, or you cannot see it.</p>
        <p>
          <Link className="button button--primary" href="/">
            Go to the home page
          </Link>
        </p>
      </Card>
    </AppShell>
  );
}
