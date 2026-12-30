export interface NoticeProps {
  readonly message?: string | undefined;
}

export function FormError({ message }: NoticeProps) {
  return message === undefined ? null : (
    <p className="notice notice--error" role="alert">
      {message}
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
