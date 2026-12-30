export type JobProgressState =
  | "picked"
  | "submitted"
  | "changes-requested"
  | "accepted"
  | "completed";

export interface JobProgressProps {
  readonly state: JobProgressState;
}

type StepPosition = "done" | "current" | "upcoming";

const stepLabels: Readonly<Record<JobProgressState, string>> = {
  picked: "Picked",
  submitted: "Submitted",
  "changes-requested": "Changes requested",
  accepted: "Accepted",
  completed: "Paid and completed",
};

const usualSteps: readonly JobProgressState[] = [
  "picked",
  "submitted",
  "accepted",
  "completed",
];

const reworkSteps: readonly JobProgressState[] = [
  "picked",
  "submitted",
  "changes-requested",
  "accepted",
  "completed",
];

const positionNames: Readonly<Record<StepPosition, string>> = {
  done: "Done",
  current: "Current step",
  upcoming: "Not started",
};

function positionOf(
  index: number,
  currentIndex: number,
  state: JobProgressState,
): StepPosition {
  if (index < currentIndex || state === "completed") {
    return "done";
  }
  return index === currentIndex ? "current" : "upcoming";
}

export function JobProgress({ state }: JobProgressProps) {
  const steps = state === "changes-requested" ? reworkSteps : usualSteps;
  const currentIndex = steps.indexOf(state);
  return (
    <ol className="steps" aria-label="Job progress">
      {steps.map((step, index) => {
        const position = positionOf(index, currentIndex, state);
        return (
          <li
            key={step}
            className={`step step--${position}`}
            aria-current={index === currentIndex ? "step" : undefined}
          >
            <span className="step__marker" aria-hidden="true">
              {position === "done" ? "✓" : index + 1}
            </span>
            <span className="step__label">{stepLabels[step]}</span>
            <span className="visually-hidden">: {positionNames[position]}</span>
          </li>
        );
      })}
    </ol>
  );
}
