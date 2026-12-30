import "server-only";
import type { Route } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Card } from "../../shared/ui";
import { getViewer, SiteShell } from "../01-accounts";
import { EditProfileForm } from "./edit-profile-form";
import { ProfileCard } from "./profile-card";
import type { GetProfileError, Profile } from "./profiles";
import { getOwnProfile, getProfile } from "./server";

type Loaded =
  | { readonly state: "ready"; readonly profile: Profile }
  | { readonly state: "failed"; readonly message: string };

async function load(
  read: () => ReturnType<typeof getProfile>,
): Promise<Loaded> {
  const viewer = await getViewer();
  if (viewer.state === "unconfigured" || viewer.state === "unavailable") {
    return { state: "failed", message: "Profiles are not available right now." };
  }
  if (viewer.state === "unfinished") {
    redirect("/finish-account");
  }
  const result = await read();
  return result.ok
    ? { state: "ready", profile: result.value }
    : { state: "failed", message: failureMessage(result.error) };
}

function failureMessage(error: GetProfileError): string {
  switch (error.code) {
    case "unauthenticated":
      return redirect("/sign-in");
    case "not-found":
      return notFound();
    case "unavailable":
      return "We could not load this profile. Reload the page in a moment.";
  }
}

function Failed({
  currentPath,
  message,
}: {
  readonly currentPath?: Route;
  readonly message: string;
}) {
  return (
    <SiteShell {...(currentPath && { currentPath })}>
      <Card title="Profile" titleAs="h1">
        <p>{message}</p>
      </Card>
    </SiteShell>
  );
}

export async function OwnProfileScreen() {
  const loaded = await load(getOwnProfile);
  if (loaded.state === "failed") {
    return <Failed currentPath="/profile" message={loaded.message} />;
  }
  return (
    <SiteShell currentPath="/profile">
      <ProfileCard profile={loaded.profile}>
        <p>
          <Link href="/profile/edit">Edit profile</Link>
        </p>
        <p>
          Signed-in users can see your profile at{" "}
          <Link href={`/profiles/${loaded.profile.accountId.value}`}>your profile link</Link>.
        </p>
      </ProfileCard>
    </SiteShell>
  );
}

export async function EditProfileScreen() {
  const loaded = await load(getOwnProfile);
  if (loaded.state === "failed") {
    return <Failed message={loaded.message} />;
  }
  return (
    <SiteShell>
      <EditProfileForm profile={loaded.profile} />
    </SiteShell>
  );
}

export async function ProfileScreen({
  params,
}: {
  readonly params: Promise<{ readonly accountId: string }>;
}) {
  const { accountId } = await params;
  const loaded = await load(() => getProfile(accountId));
  if (loaded.state === "failed") {
    return <Failed message={loaded.message} />;
  }
  return (
    <SiteShell>
      <ProfileCard profile={loaded.profile} />
    </SiteShell>
  );
}
