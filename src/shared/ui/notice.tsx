import Link from "next/link";

export interface NoticeProps {
  readonly message?: string | undefined;
}

export function FormError({
  message,
  signedOut = false,
}: NoticeProps & { readonly signedOut?: boolean }) {
  return message === undefined ? null : (
    <p className="notice notice--error" role="alert">
      {message}
      {signedOut ? (
        <>
          {" "}
          <Link className="text-link" href="/sign-in" target="_blank">
            Sign in in a new tab
          </Link>
        </>
      ) : null}
    </p>
  );
}

export function FormStatus({ message }: NoticeProps) {
  return (
    <div role="status">
      {message === undefined ? null : (
        <p className="notice notice--success">{message}</p>
      )}
    </div>
  );
}
