import "server-only";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  Card,
  EmptyState,
  Pagination,
  ProblemCard,
  ProblemList,
  RewardBadge,
} from "../../shared/ui";
import { getViewer, SiteShell } from "../01-accounts";
import {
  categoryNames,
  formatReward,
  headingNames,
  ticketLabel,
} from "../03-problems/format";
import { TicketFields } from "../03-problems/ticket-fields";
import { PageNotice } from "../03-problems/page-notice";
import { ReportSection } from "../06-moderation";
import {
  listImages,
  PageLogo,
  PagePhotos,
  type PageImage,
} from "../08-page-images";
import { metaDescription, tradeNames } from "./format";
import type { PublicJob, PublicPage, ReadPublicError } from "./reading";
import {
  listPublicJobs,
  pageOwner,
  readPublicJob,
  readPublicPage,
} from "./server";

type SearchParams = Promise<
  Readonly<Record<string, string | readonly string[] | undefined>>
>;

type PageParams = Promise<{ readonly pageId: string }>;

type JobParams = Promise<{ readonly jobId: string }>;

const unavailable = "We could not load this page. Wait a moment, then reload it.";

function failedMetadata(error: ReadPublicError): Metadata {
  return {
    title:
      error.code === "not-found"
        ? "Page not found | vend/r"
        : "Page not available | vend/r",
  };
}

export async function publicPageMetadata({
  params,
}: {
  readonly params: PageParams;
}): Promise<Metadata> {
  const { pageId } = await params;
  const result = await readPublicPage(pageId);
  if (!result.ok) {
    return failedMetadata(result.error);
  }
  const page = result.value;
  return {
    title: `${page.displayName} | vend/r`,
    description: metaDescription(
      `${tradeNames[page.trade]}. ${page.kind === "business" ? page.story : page.about}`,
    ),
  };
}

export async function publicJobMetadata({
  params,
}: {
  readonly params: JobParams;
}): Promise<Metadata> {
  const { jobId } = await params;
  const result = await readPublicJob(jobId);
  if (!result.ok) {
    return failedMetadata(result.error);
  }
  const job = result.value;
  return {
    title: `${job.title} | vend/r`,
    description: metaDescription(
      `${formatReward(job.rewardUsd)}${job.rewardUsd === null ? ":" : ""} job from ${job.displayName}. ${job.description}`,
    ),
  };
}

async function isVendor(): Promise<boolean> {
  const viewer = await getViewer();
  return viewer.state === "member" && viewer.account.role === "business";
}

async function otherMember(pageId: string) {
  const viewer = await getViewer();
  if (viewer.state !== "member") {
    return null;
  }
  const owner = await pageOwner(pageId);
  return owner && owner.value !== viewer.account.id.value ? owner : null;
}

function PageDetails({
  page,
  images,
  reportable,
}: {
  readonly page: PublicPage;
  readonly images: readonly PageImage[];
  readonly reportable: boolean;
}) {
  return (
    <Card title={page.displayName} titleAs="h1">
      <PageLogo
        images={images}
        name={page.displayName}
        reportable={reportable}
      />
      <p className="meta">
        {page.kind === "business" ? "Vendor" : "Developer"} ·{" "}
        {tradeNames[page.trade]}
      </p>
      <dl className="details">
        {page.kind === "business" ? (
          <>
            <dt>Story</dt>
            <dd>{page.story}</dd>
            <dt>Goods</dt>
            <dd>{page.goods}</dd>
            <dt>Address</dt>
            <dd>{page.address}</dd>
            <dt>Opening hours</dt>
            <dd>{page.openingHours}</dd>
          </>
        ) : (
          <>
            <dt>About</dt>
            <dd>{page.about}</dd>
            <dt>Start price</dt>
            <dd>{formatReward(page.startPriceUsd)}</dd>
          </>
        )}
      </dl>
    </Card>
  );
}

async function OpenJobs({
  pageId,
  searchParams,
}: {
  readonly pageId: string;
  readonly searchParams: SearchParams;
}) {
  const { after } = await searchParams;
  const result = await listPublicJobs(pageId, after);
  if (!result.ok) {
    return (
      <p>
        {result.error.code === "not-found"
          ? "That page link is not valid."
          : "We could not load the open jobs. Wait a moment, then reload the page."}
      </p>
    );
  }
  const { items, next } = result.value;
  return (
    <>
      <h2>Open jobs</h2>
      {after ? (
        <p>
          <Link className="text-link" href={`/neighbors/${pageId}`}>
            Show newest
          </Link>
        </p>
      ) : null}
      {items.length === 0 && after ? (
        <p>That page link is not valid.</p>
      ) : items.length === 0 ? (
        <EmptyState title="No open jobs" titleAs="h3">
          Look again later.
        </EmptyState>
      ) : (
        <ProblemList>
          {items.map((job) => (
            <ProblemCard
              key={job.id.value}
              href={`/open-jobs/${job.id.value}`}
              title={job.title}
              reward={formatReward(job.rewardUsd)}
              status={{ tone: "open", label: "Open" }}
              summary={job.summary}
              meta={[
                ticketLabel(job.ticketNumber),
                ...headingNames(job.heading),
                categoryNames[job.category],
              ].join(" · ")}
            />
          ))}
        </ProblemList>
      )}
      <Pagination
        nextHref={
          next === null ? undefined : `/neighbors/${pageId}?after=${next}`
        }
      />
    </>
  );
}

export async function PublicPageScreen({
  params,
  searchParams,
}: {
  readonly params: PageParams;
  readonly searchParams: SearchParams;
}) {
  const { pageId } = await params;
  const result = await readPublicPage(pageId);
  if (!result.ok) {
    return result.error.code === "not-found" ? (
      notFound()
    ) : (
      <PageNotice title="Public page" message={unavailable} />
    );
  }
  const page = result.value;
  const [reportable, listed, vendor] = await Promise.all([
    otherMember(page.id.value),
    listImages(page.id.value),
    isVendor(),
  ]);
  const images = listed.ok ? listed.value : [];
  return (
    <SiteShell>
      <PageDetails
        page={page}
        images={images}
        reportable={reportable !== null}
      />
      {vendor && page.kind === "developer" ? (
        <p>
          <Link
            className="button button--primary"
            href={`/neighbors/${page.id.value}/send-job`}
          >
            Send a job
          </Link>
        </p>
      ) : null}
      <PagePhotos
        images={images}
        name={page.displayName}
        reportable={reportable !== null}
      />
      {page.kind === "business" ? (
        <OpenJobs pageId={page.id.value} searchParams={searchParams} />
      ) : null}
      {reportable ? (
        <ReportSection
          key={reportable.value}
          kind="account"
          targetId={reportable.value}
        />
      ) : null}
    </SiteShell>
  );
}

async function NextStep({ job }: { readonly job: PublicJob }) {
  const viewer = await getViewer();
  if (viewer.state === "visitor") {
    return (
      <p>
        To apply,{" "}
        <Link href="/sign-up">sign up for a developer account</Link> or{" "}
        <Link href="/sign-in">sign in</Link>.
      </p>
    );
  }
  return viewer.state === "member" ? (
    <p>
      <Link className="text-link" href={`/problems/${job.id.value}`}>
        {viewer.account.role === "developer"
          ? "Apply for this job"
          : "See this problem"}
      </Link>
    </p>
  ) : null;
}

export async function PublicJobScreen({
  params,
}: {
  readonly params: JobParams;
}) {
  const { jobId } = await params;
  const result = await readPublicJob(jobId);
  if (!result.ok) {
    return result.error.code === "not-found" ? (
      notFound()
    ) : (
      <PageNotice title="Open job" message={unavailable} />
    );
  }
  const job = result.value;
  const reportable = await otherMember(job.pageId.value);
  return (
    <SiteShell>
      <Card title={job.title} titleAs="h1">
        <p className="badges">
          <RewardBadge reward={formatReward(job.rewardUsd)} />
        </p>
        <p className="meta">
          {ticketLabel(job.ticketNumber)} · Posted by{" "}
          <Link href={`/neighbors/${job.pageId.value}`}>{job.displayName}</Link>
        </p>
        <TicketFields
          category={job.category}
          description={job.description}
          doneWhen={job.doneWhen}
          ticket={job.ticket}
        />
        <NextStep job={job} />
      </Card>
      {reportable ? (
        <ReportSection key={job.id.value} kind="problem" targetId={job.id.value} />
      ) : null}
    </SiteShell>
  );
}
