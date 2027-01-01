import "server-only";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Card } from "../../shared/ui";
import { getMember, readTrade, SiteShell, type Role } from "../01-accounts";
import { PageNotice } from "../03-problems/page-notice";
import { EditImages } from "../08-page-images";
import { tradeNames } from "./format";
import type { OwnPage } from "./owning";
import { PageForm } from "./page-form";
import { tradesByRole } from "../../shared/trades";
import { pageLimits } from "./schemas";
import { getOwnPage } from "./server";
import { VisibilityForm } from "./visibility-form";

const title = "My public page";

function Visibility({
  role,
  page,
}: {
  readonly role: Role;
  readonly page: OwnPage | null;
}) {
  return (
    <Card title="Who can see it">
      <div role="status">
        <p>
          {page?.isPublic
            ? "Your public page is on. Anyone can read it, also without an account."
            : "Your public page is off. Visitors cannot read it."}
        </p>
      </div>
      {page?.isPublic ? (
        <p>
          <Link className="text-link" href={`/neighbors/${page.id.value}`}>
            See your public page
          </Link>
        </p>
      ) : null}
      <p>
        {role === "business"
          ? "When the page is on, signed-in developers also see it in the list of vendors."
          : "When the page is on, signed-in vendors also see it in the list of developers."}
      </p>
      {role === "business" ? (
        <p>
          When the page is on, anyone can also read your open problems. This
          includes problems that you posted before.
        </p>
      ) : null}
      {page ? (
        <VisibilityForm isPublic={page.isPublic} />
      ) : (
        <p>Save your page before you turn it on.</p>
      )}
    </Card>
  );
}

export async function EditPublicPageScreen() {
  const member = await getMember();
  if (!member) {
    return <PageNotice title={title} message="Public pages are not available now." />;
  }
  const result = await getOwnPage();
  if (!result.ok) {
    return result.error.code === "unauthenticated" ? (
      redirect("/sign-in")
    ) : (
      <PageNotice
        title={title}
        message="We could not load your public page. Wait a moment, then reload the page."
      />
    );
  }
  const page = result.value;
  const chosenAtSetup = page
    ? undefined
    : await readTrade(member.id.value);
  return (
    <SiteShell>
      <PageForm
        role={member.role}
        page={page}
        defaultTrade={chosenAtSetup}
        trades={tradesByRole[member.role].map((value) => ({
          value,
          label: tradeNames[value],
        }))}
        limits={pageLimits}
      />
      <EditImages
        pageId={page?.id.value ?? null}
        describePhotos={member.role === "developer"}
      />
      <Visibility role={member.role} page={page} />
    </SiteShell>
  );
}
