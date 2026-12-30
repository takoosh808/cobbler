import "server-only";
import type { Route } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { Card } from "../../shared/ui";
import { EmailRequestForm } from "./email-request-form";
import { NewPasswordForm } from "./new-password-form";
import { hasEmailProof } from "./server";
import { SiteShell } from "./site-shell";
import { getViewer } from "./viewer";

async function AccountServicePage({
  title,
  children,
}: {
  readonly title: string;
  readonly children: ReactNode;
}) {
  const viewer = await getViewer();
  return (
    <SiteShell>
      {viewer.state !== "unconfigured" && viewer.state !== "unavailable" ? (
        children
      ) : (
        <Card title={title} titleAs="h1">
          <p>This is not available right now.</p>
        </Card>
      )}
    </SiteShell>
  );
}

const signInPath: Route = "/sign-in";

export async function ForgotPasswordScreen({
  searchParams,
}: {
  readonly searchParams: Promise<{ readonly reason?: string | string[] }>;
}) {
  const { reason } = await searchParams;
  return (
    <AccountServicePage title="Reset your password">
      <Card title="Reset your password" titleAs="h1">
        {reason === "session-ended" ? (
          <p>
            You were signed out before finishing, possibly because the password
            was changed somewhere else. Get a new link to continue.
          </p>
        ) : null}
        <p>Enter your email and we will send you a link.</p>
        <EmailRequestForm kind="reset" />
        <p>
          <Link href={signInPath}>Back to sign in</Link>
        </p>
      </Card>
    </AccountServicePage>
  );
}

export async function ResetPasswordScreen() {
  const viewer = await getViewer();
  if (viewer.state === "unfinished") {
    redirect("/finish-account");
  }
  const recovering = viewer.state === "member" && (await hasEmailProof());
  return (
    <AccountServicePage title="Set a new password">
      {recovering ? (
        <NewPasswordForm />
      ) : (
        <Card title="Set a new password" titleAs="h1">
          <p>To set a new password, open a fresh reset link from your email.</p>
          <p>
            <Link href="/forgot-password">Request a new reset link</Link>
          </p>
        </Card>
      )}
    </AccountServicePage>
  );
}

export function LinkErrorScreen() {
  return (
    <AccountServicePage title="That link did not work">
      <Card title="That link did not work" titleAs="h1">
        <p>It may have expired or already been used.</p>
        <p>
          Already used it? <Link href={signInPath}>Sign in</Link>. If you have
          not chosen a password yet,{" "}
          <Link href="/forgot-password">get a new link</Link>.
        </p>
        <h2>Confirming your email?</h2>
        <EmailRequestForm kind="confirmation" />
        <h2>Resetting your password?</h2>
        <p>
          <Link href="/forgot-password">Request a new reset link</Link>
        </p>
      </Card>
    </AccountServicePage>
  );
}
