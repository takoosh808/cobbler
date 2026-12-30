import "server-only";
import { redirect } from "next/navigation";
import { Card } from "../../shared/ui";
import { ConfirmLinkForm } from "./confirm-form";
import { emailLinkDestinations } from "./destinations";
import { emailLinkInput } from "./schemas";
import { SiteShell } from "./site-shell";
import { getViewer } from "./viewer";

const wording = {
  email: { title: "Confirm your email", label: "Confirm email" },
  recovery: { title: "Reset your password", label: "Continue" },
} as const;

export async function ConfirmLinkScreen({
  searchParams,
}: {
  readonly searchParams: Promise<Readonly<Record<string, unknown>>>;
}) {
  const parsed = emailLinkInput.safeParse(await searchParams);
  if (!parsed.success) {
    redirect(emailLinkDestinations.failed);
  }
  const { token_hash, type } = parsed.data;
  const viewer = await getViewer();
  return (
    <SiteShell>
      <Card title={wording[type].title} titleAs="h1">
        {viewer.state === "member" || viewer.state === "unfinished" ? (
          <p>
            You are signed in. If you continue, you sign in to the account that
            got this link.
          </p>
        ) : null}
        <p>Select the button to use your email link.</p>
        <ConfirmLinkForm
          tokenHash={token_hash}
          type={type}
          label={wording[type].label}
        />
      </Card>
    </SiteShell>
  );
}
