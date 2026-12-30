export interface SubmissionBlockProps {
  readonly link: string;
  readonly notes: string;
  readonly title?: string;
  readonly titleAs?: "h2" | "h3";
}

export interface FeedbackBlockProps {
  readonly feedback: string;
  readonly title?: string;
  readonly titleAs?: "h2" | "h3";
}

export function SubmissionBlock({
  link,
  notes,
  title = "Submitted work",
  titleAs: Title = "h2",
}: SubmissionBlockProps) {
  return (
    <div className="card">
      <Title>{title}</Title>
      <dl className="details">
        <dt>Link</dt>
        <dd>
          <a href={link} rel="nofollow noopener noreferrer">
            {link}
          </a>
        </dd>
        <dt>Notes</dt>
        <dd>{notes === "" ? "No notes." : notes}</dd>
      </dl>
    </div>
  );
}

export function FeedbackBlock({
  feedback,
  title = "Changes requested",
  titleAs: Title = "h2",
}: FeedbackBlockProps) {
  return (
    <div className="card feedback">
      <Title>{title}</Title>
      <p className="feedback__text">{feedback}</p>
    </div>
  );
}
