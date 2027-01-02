import "server-only";
import type { Route } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  EmptyState,
  FilterBar,
  Pagination,
  ProfileCard,
  ProfileList,
  SelectField,
} from "../../shared/ui";
import { tradeNames, tradesByRole } from "../../shared/trades";
import { getMember, SiteShell, type Role } from "../01-accounts";
import { PageNotice } from "../03-problems/page-notice";
import { listDirectory } from "./server";

type SearchParams = Promise<
  Readonly<Record<string, string | readonly string[] | undefined>>
>;

interface Directory {
  readonly path: "/vendors" | "/developers";
  readonly other: "/vendors" | "/developers";
  readonly title: string;
  readonly many: string;
  readonly listed: Role;
}

const vendors: Directory = {
  path: "/vendors",
  other: "/developers",
  title: "Vendors",
  many: "vendors",
  listed: "business",
};

const developers: Directory = {
  path: "/developers",
  other: "/vendors",
  title: "Developers",
  many: "developers",
  listed: "developer",
};

const eagerCards = 2;

async function DirectoryScreen({
  directory,
  searchParams,
}: {
  readonly directory: Directory;
  readonly searchParams: SearchParams;
}) {
  const { path, title, many, listed } = directory;
  const member = await getMember();
  if (!member) {
    return (
      <PageNotice title={title} message={`The list of ${many} is not available now.`} />
    );
  }
  if (member.role === listed) {
    redirect(directory.other);
  }
  const trades = tradesByRole[listed];
  const { trade, after } = await searchParams;
  const result = await listDirectory(trades, { trade, after });
  if (!result.ok) {
    return (
      <PageNotice
        title={title}
        message={
          result.error.code === "invalid-input"
            ? "That filter or page link is not valid."
            : `We could not load the ${many}. Wait a moment, then reload the page.`
        }
        currentPath={path}
        link={{ href: path, label: `Show all ${many}` }}
      />
    );
  }
  const { items, next } = result.value;
  const chosen = trades.find((value) => value === trade);
  const filter = new URLSearchParams(chosen && { trade: chosen });
  const first: Route = chosen ? `${path}?${filter.toString()}` : path;
  const following: Route | undefined =
    next === null
      ? undefined
      : `${path}?${new URLSearchParams([...filter, ["after", next]]).toString()}`;
  return (
    <SiteShell currentPath={path}>
      <h1>{title}</h1>
      <FilterBar
        action={path}
        label={`Filter ${many}`}
        clearHref={chosen ? path : undefined}
      >
        <SelectField
          key={chosen ?? ""}
          name="trade"
          label="Trade"
          placeholder="All trades"
          defaultValue={chosen ?? ""}
          options={trades.map((value) => ({ value, label: tradeNames[value] }))}
        />
      </FilterBar>
      {after ? (
        <p>
          <Link className="text-link" href={first}>
            Show first page
          </Link>
        </p>
      ) : null}
      {items.length === 0 ? (
        <EmptyState
          title={
            after
              ? "No more pages"
              : chosen
                ? `No ${many} in this trade`
                : `No ${many} yet`
          }
        >
          {after
            ? "The list changed. Show the first page."
            : chosen
              ? "Look again later."
              : "A page shows here when its owner turns it on."}
        </EmptyState>
      ) : (
        <ProfileList>
          {items.map((profile, index) => (
            <ProfileCard
              key={profile.id.value}
              href={`/neighbors/${profile.id.value}`}
              name={profile.name}
              trade={tradeNames[profile.trade]}
              summary={profile.summary}
              mark={profile.professor ? "Approved professor" : undefined}
              eager={index < eagerCards}
              image={
                profile.image === null
                  ? undefined
                  : {
                      src: `/images/${profile.image.id}/card`,
                      width: profile.image.width,
                      height: profile.image.height,
                      alt:
                        profile.image.description ??
                        `${profile.image.kind === "logo" ? "Logo" : "Photo"} of ${profile.name}`,
                      fit: profile.image.kind === "logo" ? "contain" : "cover",
                    }
              }
            />
          ))}
        </ProfileList>
      )}
      <Pagination nextHref={following} />
    </SiteShell>
  );
}

export function VendorDirectoryScreen({
  searchParams,
}: {
  readonly searchParams: SearchParams;
}) {
  return <DirectoryScreen directory={vendors} searchParams={searchParams} />;
}

export function DeveloperDirectoryScreen({
  searchParams,
}: {
  readonly searchParams: SearchParams;
}) {
  return (
    <DirectoryScreen directory={developers} searchParams={searchParams} />
  );
}
