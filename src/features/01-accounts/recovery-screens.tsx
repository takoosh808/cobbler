import "server-only";
import type { Route } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { Card } from "../../shared/ui";
import { EmailRequestForm } from "./email-request-form";
import { NewPasswordForm } from "./new-password-form";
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
      {viewer.state === "visitor" || viewer.state === "member" ? (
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

export function ForgotPasswordScreen() {
  return (
    <AccountServicePage title="Reset your password">
      <Card title="Reset your password" titleAs="h1">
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
  return (
    <AccountServicePage title="Set a new password">
      {viewer.state === "member" ? (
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
