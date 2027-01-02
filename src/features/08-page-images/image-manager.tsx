"use client";

import Image from "next/image";
import { useState, useTransition, type SyntheticEvent } from "react";
import {
  Button,
  ConfirmButton,
  FormError,
  FormStatus,
} from "../../shared/ui";
import { useFormAction } from "../../shared/use-form-action";
import {
  addImageAction,
  removeImageAction,
  type AddImageState,
} from "./actions";
import type { PageImage } from "./images";
import { resizeImage } from "./resize";
import { imageLimits, type ImageKind } from "./schemas";

const names = { logo: "logo", photo: "photo" } as const;

const messages: Readonly<
  Record<Extract<AddImageState, { status: "failed" }>["error"], string>
> = {
  "wrong-type": "Select a JPEG, PNG or WebP image.",
  "too-large": "This image is too large. Select a smaller image.",
  full: "No space is available. Remove an image or try again in five minutes if an upload failed.",
  "no-page": "Save your page before you add images.",
  "rate-limited":
    "You added too many images today. Wait until tomorrow, then try again.",
  unauthenticated: "You are signed out. Sign in, then try again.",
  unavailable: "We could not add the image. Wait a moment, then try again.",
};

function RemoveForm({
  image,
  label,
}: {
  readonly image: PageImage;
  readonly label: string;
}) {
  const { state, pending, form } = useFormAction(removeImageAction, {
    status: "idle",
  });
  return (
    <form {...form}>
      <input type="hidden" name="imageId" value={image.id} />
      <FormError
        message={
          state.status === "failed"
            ? "We could not remove the image. Wait a moment, then try again."
            : undefined
        }
      />
      <ConfirmButton
        label={`Remove ${label}`}
        question="The image is deleted. You cannot undo this."
        confirmLabel="Delete image"
        pending={pending}
      />
    </form>
  );
}

function AddForm({
  kind,
  count,
}: {
  readonly kind: ImageKind;
  readonly count: number;
}) {
  const [state, setState] = useState<AddImageState>({ status: "idle" });
  const [pending, startTransition] = useTransition();
  const full = count >= imageLimits.count[kind];
  const inputId = `add-${kind}`;

  function onSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    const file = new FormData(event.currentTarget).get("image");
    if (!(file instanceof File) || file.size === 0) {
      setState({ status: "failed", error: "wrong-type" });
      return;
    }
    startTransition(async () => {
      const resized = await resizeImage(file, kind);
      if (!resized) {
        setState({ status: "failed", error: "wrong-type" });
        return;
      }
      const upload = new FormData();
      upload.set("image", resized, "image");
      setState(
        await addImageAction(kind, upload).catch(
          (): AddImageState => ({ status: "failed", error: "unavailable" }),
        ),
      );
    });
  }

  return (
    <>
      <FormError
        message={
          state.status === "failed" ? messages[state.error] : undefined
        }
      />
      <FormStatus
        message={
          state.status === "added" && !pending
            ? `We added your ${names[kind]}.`
            : undefined
        }
      />
      {full ? (
        <p>
          {kind === "logo"
            ? "To use a different logo, remove this one first."
            : `You have ${String(count)} photos. This is the maximum.`}
        </p>
      ) : (
        <form onSubmit={onSubmit} className="form">
          <div className="field">
            <label htmlFor={inputId}>
              {kind === "logo" ? "Logo file" : "Photo file"}
            </label>
            <p className="field__hint" id={`${inputId}-hint`}>
              {kind === "logo"
                ? "One JPEG, PNG or WebP image."
                : `Up to ${String(imageLimits.count.photo)} photos. JPEG, PNG or WebP.`}
            </p>
            <input
              key={count}
              id={inputId}
              className="field__control"
              type="file"
              name="image"
              accept="image/jpeg,image/png,image/webp"
              aria-describedby={`${inputId}-hint`}
              required
            />
          </div>
          <Button type="submit" pending={pending}>
            {kind === "logo" ? "Add logo" : "Add photo"}
          </Button>
        </form>
      )}
    </>
  );
}

export function ImageManager({
  images,
}: {
  readonly images: readonly PageImage[];
}) {
  return (
    <>
      {(["logo", "photo"] as const).map((kind) => {
        const shown = images.filter((image) => image.kind === kind);
        return (
          <section key={kind} className="images">
            <h3>{kind === "logo" ? "Logo" : "Photos"}</h3>
            <div role="status">
              <p>
                {shown.length === 0
                  ? kind === "logo"
                    ? "No logo."
                    : "No photos."
                  : kind === "logo"
                    ? "1 logo."
                    : `Photos: ${String(shown.length)}.`}
              </p>
            </div>
            {shown.length === 0 ? null : (
              <ul className="photos">
                {shown.map((image, index) => {
                  const label =
                    kind === "logo" ? "logo" : `photo ${String(index + 1)}`;
                  return (
                    <li key={image.id}>
                      <Image
                        unoptimized
                        src={`/images/${image.id}`}
                        width={image.width}
                        height={image.height}
                        alt={`Your ${label}`}
                        className={kind === "logo" ? "logo" : "photo"}
                      />
                      <RemoveForm image={image} label={label} />
                    </li>
                  );
                })}
              </ul>
            )}
            <AddForm kind={kind} count={shown.length} />
          </section>
        );
      })}
    </>
  );
}
