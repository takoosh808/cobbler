import type { Route } from "next";
import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";

export interface ProfileImage {
  readonly src: string;
  readonly width: number;
  readonly height: number;
  readonly alt: string;
  readonly fit: "contain" | "cover";
}

export interface ProfileCardProps<Path extends string = string> {
  readonly href: Route<Path>;
  readonly name: string;
  readonly trade: string;
  readonly summary: string;
  readonly mark?: string | undefined;
  readonly image?: ProfileImage | undefined;
  readonly eager?: boolean;
}

export function ProfileList({ children }: { readonly children: ReactNode }) {
  return <ul className="stack-list">{children}</ul>;
}

export function ProfileCard<Path extends string>({
  href,
  name,
  trade,
  summary,
  mark,
  image,
  eager = false,
}: ProfileCardProps<Path>) {
  return (
    <li className="profile-card">
      {image === undefined ? (
        <div className="profile-card__image profile-card__image--none">
          No image
        </div>
      ) : (
        <Image
          unoptimized
          src={image.src}
          width={image.width}
          height={image.height}
          alt={image.alt}
          loading={eager ? "eager" : "lazy"}
          className={`profile-card__image profile-card__image--${image.fit}`}
        />
      )}
      <div className="profile-card__text">
        <h2>
          <Link className="profile-card__link" href={href} prefetch={false}>
            {name}
          </Link>
        </h2>
        <p className="meta">{trade}</p>
        <p className="profile-card__summary">{summary}</p>
        {mark === undefined ? null : <p className="badge badge--open">{mark}</p>}
      </div>
    </li>
  );
}
