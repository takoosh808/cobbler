import { categoryNames, priorityNames, typeNames } from "./format";
import type { ProblemCategory, Ticket } from "./problems";

export function TicketFields({
  category,
  description,
  doneWhen,
  ticket,
}: {
  readonly category: ProblemCategory;
  readonly description: string;
  readonly doneWhen: string;
  readonly ticket: Ticket | null;
}) {
  return (
    <dl className="details">
      {ticket ? (
        <>
          <dt>Type</dt>
          <dd>{typeNames[ticket.type]}</dd>
          <dt>Priority</dt>
          <dd>{priorityNames[ticket.priority]}</dd>
        </>
      ) : null}
      <dt>Category</dt>
      <dd>{categoryNames[category]}</dd>
      <dt>{ticket ? "Current result" : "Description"}</dt>
      <dd>{description}</dd>
      {ticket?.type === "bug" ? (
        <>
          <dt>Steps to reproduce</dt>
          <dd>{ticket.stepsToReproduce}</dd>
        </>
      ) : null}
      {ticket ? (
        <>
          <dt>Expected result</dt>
          <dd>{ticket.expectedResult}</dd>
        </>
      ) : null}
      <dt>Done when</dt>
      <dd>{doneWhen}</dd>
      {ticket?.technology ? (
        <>
          <dt>Technology</dt>
          <dd>{ticket.technology}</dd>
        </>
      ) : null}
      {ticket?.link ? (
        <>
          <dt>Link</dt>
          <dd>
            <a href={ticket.link} rel="nofollow noopener noreferrer">
              {ticket.link}
            </a>
          </dd>
        </>
      ) : null}
    </dl>
  );
}
