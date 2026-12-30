import type { ReactNode } from "react";
import { Card } from "../../shared/ui";
import type { Role } from "../01-accounts";
import type { Profile } from "./profiles";

const roleNames: Readonly<Record<Role, string>> = {
  business: "Business",
  developer: "Developer",
};

export function ProfileCard({
  profile,
  children,
}: {
  readonly profile: Profile;
  readonly children?: ReactNode;
}) {
  return (
    <Card title={profile.displayName} titleAs="h1">
      <dl className="details">
        <dt>Role</dt>
        <dd>{roleNames[profile.role]}</dd>
        <dt>Bio</dt>
        <dd>{profile.bio === "" ? "No bio yet." : profile.bio}</dd>
        <dt>Website</dt>
        <dd>
          {profile.websiteUrl === null ? (
            "No website yet."
          ) : (
            <a href={profile.websiteUrl} rel="nofollow noopener noreferrer">
              {profile.websiteUrl}
            </a>
          )}
        </dd>
      </dl>
      {children}
    </Card>
  );
}
