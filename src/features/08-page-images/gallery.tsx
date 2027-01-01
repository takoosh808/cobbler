import "server-only";
import Image from "next/image";
import { ReportSection } from "../06-moderation";
import type { PageImage } from "./images";

function Shown({
  image,
  label,
  name,
  reportable,
}: {
  readonly image: PageImage;
  readonly label: string;
  readonly name: string;
  readonly reportable: boolean;
}) {
  return (
    <>
      <Image
        unoptimized
        src={`/images/${image.id}`}
        width={image.width}
        height={image.height}
        alt={image.description ?? `${label} of ${name}`}
        className={image.kind}
      />
      {reportable ? (
        <ReportSection
          kind="image"
          targetId={image.id}
          title={`Report ${label.toLowerCase()}`}
        />
      ) : null}
    </>
  );
}

export function PageLogo({
  images,
  name,
  reportable,
}: {
  readonly images: readonly PageImage[];
  readonly name: string;
  readonly reportable: boolean;
}) {
  const logo = images.find((image) => image.kind === "logo");
  return logo ? (
    <div>
      <Shown
        image={logo}
        label="Logo"
        name={name}
        reportable={reportable}
      />
    </div>
  ) : null;
}

export function PagePhotos({
  images,
  name,
  reportable,
}: {
  readonly images: readonly PageImage[];
  readonly name: string;
  readonly reportable: boolean;
}) {
  const photos = images.filter((image) => image.kind === "photo");
  return photos.length === 0 ? null : (
    <>
      <h2>Photos</h2>
      <ul className="photos">
        {photos.map((image, index) => (
          <li key={image.id}>
            <Shown
              image={image}
              label={`Photo ${String(index + 1)}`}
              name={name}
              reportable={reportable}
            />
          </li>
        ))}
      </ul>
    </>
  );
}
