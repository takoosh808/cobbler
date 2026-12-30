import "server-only";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AppShell, Card } from "../../shared/ui";
import { readCaptchaSiteKey } from "./captcha";
import { SignInForm } from "./sign-in-form";
import { SignUpForm } from "./sign-up-form";
import { SiteShell } from "./site-shell";
import { getViewer } from "./viewer";

export async function HomeScreen() {
  const viewer = await getViewer();
  return (
    <SiteShell currentPath="/">
      <h1>Cobbler</h1>
      <p>
        Small businesses post real problems with small rewards. Developers solve
        them and build a public record of their work.
      </p>
      {viewer.state === "visitor" ? (
        <p>
          <Link href="/sign-up">Create an account</Link> or{" "}
          <Link href="/sign-in">sign in</Link>.
        </p>
      ) : null}
      {viewer.state === "unfinished" ? (
        <p>
          <Link href="/finish-account">Finish your account</Link>.
        </p>
      ) : null}
      {viewer.state === "member" ? (
        <p>
          You are signed in.{" "}
          {viewer.account.role === "business" ? (
            <Link href="/my-problems">Manage your problems</Link>
          ) : (
            <Link href="/problems">Browse open problems</Link>
          )}{" "}
          or <Link href="/profile">view your profile</Link>.
        </p>
      ) : null}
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
          <Link href="/">Go to the home page</Link>
        </p>
      </Card>
    </AppShell>
  );
}
