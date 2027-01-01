import "server-only";
import type { Route } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { Card } from "../../shared/ui";
import { readCaptchaSiteKey } from "./captcha";
import { EmailRequestForm } from "./email-request-form";
import { NewPasswordForm } from "./new-password-form";
import { hasEmailProof } from "./server";
import { SiteShell } from "./site-shell";
import { getViewer } from "./viewer";

function EmailRequest({ kind }: { readonly kind: "reset" | "confirmation" }) {
  const siteKey = readCaptchaSiteKey();
  return siteKey === null ? (
    <p>This is not available now.</p>
  ) : (
    <EmailRequestForm kind={kind} siteKey={siteKey} />
  );
}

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
          <p>This is not available now.</p>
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
            Your session ended before you finished. Possibly, the password changed
            in a different place. Get a new link to continue.
          </p>
        ) : null}
        <p>Enter your email and we will send you a link.</p>
        <EmailRequest kind="reset" />
        <p>
          <Link className="text-link" href={signInPath}>Go to sign in</Link>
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
          <p>To set a new password, open a new reset link from your email.</p>
          <p>
            <Link className="text-link" href="/forgot-password">Request a new reset link</Link>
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
        <p>Possibly, the link expired or you used it before.</p>
        <p>
          Did you use it before? <Link href={signInPath}>Sign in</Link>. If you did not
          select a password,{" "}
          <Link href="/forgot-password">get a new link</Link>.
        </p>
        <h2>Do you want to confirm your email?</h2>
        <EmailRequest kind="confirmation" />
        <h2>Do you want to reset your password?</h2>
        <p>
          <Link className="text-link" href="/forgot-password">Request a new reset link</Link>
        </p>
      </Card>
    </AccountServicePage>
  );
}
