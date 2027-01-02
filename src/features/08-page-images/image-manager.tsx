"use client";

import Image from "next/image";
import { useState, useTransition, type SyntheticEvent } from "react";
import {
  Button,
  ConfirmButton,
  FormError,
  FormStatus,
  TextField,
} from "../../shared/ui";
import { useFormAction } from "../../shared/use-form-action";
import {
  addImageAction,
  describeImageAction,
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
  "no-description": `Describe the photo in one line of ${String(imageLimits.description)} characters or less.`,
  "rate-limited":
    "You added too many images today. Wait until tomorrow, then try again.",
  unauthenticated: "You are signed out. Sign in, then try again.",
  unavailable: "The image may not have been added. Check before you add it again.",
};

function RemoveForm({
  image,
  label,
}: {
  readonly image: PageImage;
  readonly label: string;
}) {
  const { state, pending, form } = useFormAction(removeImageAction,
    { status: "idle" },
    { status: "failed" },
  );
  return (
    <form {...form}>
      <input type="hidden" name="imageId" value={image.id} />
      <FormError
        message={
          state.status === "failed"
            ? state.signedOut
              ? messages.unauthenticated
              : "The image may not have been removed. Check before you try again."
            : undefined
        }
        signedOut={state.status === "failed" && state.signedOut === true}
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

function DescribeForm({
  image,
  label,
}: {
  readonly image: PageImage;
  readonly label: string;
}) {
  const { state, pending, form } = useFormAction(describeImageAction,
    { status: "idle" },
    { status: "failed", error: "unavailable" },
  );
  return (
    <form {...form} className="form">
      <input type="hidden" name="imageId" value={image.id} />
      <FormError
        message={
          state.status === "failed" && state.error === "unauthenticated"
            ? messages.unauthenticated
            : undefined
        }
        signedOut
      />
      <FormStatus
        message={
          state.status === "saved" && !pending
            ? "We saved the description."
            : undefined
        }
      />
      <TextField
        id={`description-${image.id}`}
        name="description"
        label={`Description of ${label}`}
        hint={
          image.description === null
            ? "This photo has no description. Add one so that screen readers can read it."
            : "Screen readers read this."
        }
        errors={
          state.status === "failed" && state.error !== "unauthenticated"
            ? [
                state.error === "no-description"
                  ? messages["no-description"]
                  : "The description may not have been saved. Check before you send it again.",
              ]
            : undefined
        }
        defaultValue={
          (state.status === "idle"
            ? undefined
            : state.typed?.["description"]) ??
          image.description ??
          ""
        }
        maxLength={imageLimits.description}
        required
      />
      <Button type="submit" variant="secondary" pending={pending}>
        Save description
      </Button>
    </form>
  );
}

function AddForm({
  kind,
  count,
  describe,
}: {
  readonly kind: ImageKind;
  readonly count: number;
  readonly describe: boolean;
}) {
  const [state, setState] = useState<AddImageState>({ status: "idle" });
  const [pending, startTransition] = useTransition();
  const full = count >= imageLimits.count[kind];
  const inputId = `add-${kind}`;

  function add(fields: FormData) {
    const file = fields.get("image");
    const description = fields.get("description");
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
      if (typeof description === "string") {
        upload.set("description", description);
      }
      setState(
        await addImageAction(kind, upload).catch(
          (): AddImageState => ({ status: "failed", error: "unavailable" }),
        ),
      );
    });
  }

  function onSubmit(event: SyntheticEvent<HTMLFormElement>) {
    event.preventDefault();
    add(new FormData(event.currentTarget));
  }

  return (
    <>
      <FormError
        message={
          state.status === "failed" ? messages[state.error] : undefined
        }
        signedOut={
          state.status === "failed" && state.error === "unauthenticated"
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
        <form action={add} onSubmit={onSubmit} className="form">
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
          {describe ? (
            <TextField
              key={count}
              name="description"
              label="Description of the photo"
              hint="Say what the photo shows. Screen readers read this."
              maxLength={imageLimits.description}
              required
            />
          ) : null}
          <noscript>
            <p>
              Turn on JavaScript. Your browser makes the image smaller before
              the upload.
            </p>
          </noscript>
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
  describePhotos,
}: {
  readonly images: readonly PageImage[];
  readonly describePhotos: boolean;
}) {
  return (
    <>
      {(["logo", "photo"] as const).map((kind) => {
        const shown = images.filter((image) => image.kind === kind);
        return (
          <section
            key={kind}
            className="images"
            aria-labelledby={`images-${kind}`}
            data-focus-target="around"
          >
            <h3 id={`images-${kind}`}>{kind === "logo" ? "Logo" : "Photos"}</h3>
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
                        alt={
                          image.description === null
                            ? `Your ${label}`
                            : `Your ${label}: ${image.description}`
                        }
                        className={kind === "logo" ? "logo" : "photo"}
                      />
                      {describePhotos && kind === "photo" ? (
                        <DescribeForm image={image} label={label} />
                      ) : null}
                      <RemoveForm image={image} label={label} />
                    </li>
                  );
                })}
              </ul>
            )}
            <AddForm
              kind={kind}
              count={shown.length}
              describe={describePhotos && kind === "photo"}
            />
          </section>
        );
      })}
    </>
  );
}
