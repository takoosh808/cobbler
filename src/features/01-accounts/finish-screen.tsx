import "server-only";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Card } from "../../shared/ui";
import { FinishAccountForm } from "./finish-form";
import { hasEmailProof } from "./server";
import { SiteShell } from "./site-shell";
import { getViewer } from "./viewer";

export async function FinishAccountScreen() {
  const viewer = await getViewer();
  if (viewer.state === "visitor") {
    redirect("/sign-in");
  }
  if (viewer.state === "member") {
    redirect("/profile");
  }
  const proven = viewer.state === "unfinished" && (await hasEmailProof());
  return (
    <SiteShell currentPath="/finish-account">
      {proven ? (
        <FinishAccountForm />
      ) : (
        <Card title="Finish your account" titleAs="h1">
          {viewer.state === "unfinished" ? (
            <>
              <p>To finish your account, open a new link from your email.</p>
              <p>
                <Link className="text-link" href="/forgot-password">Email me a new link</Link>
              </p>
            </>
          ) : (
            <p>This is not available now.</p>
          )}
        </Card>
      )}
    </SiteShell>
  );
}
