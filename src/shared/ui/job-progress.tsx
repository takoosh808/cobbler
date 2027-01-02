import Image from "next/image";

export type JobProgressState =
  | "picked"
  | "submitted"
  | "changes-requested"
  | "accepted"
  | "completed";

export interface JobProgressProps {
  readonly state: JobProgressState;
  readonly paymentConfirmed?: boolean;
  readonly unpaid?: boolean;
  readonly direct?: boolean;
}

type Step = "pick" | "submit" | "rework" | "review" | "payment" | "finish";

type StepPosition = "done" | "current" | "upcoming";

const stepLabels: Readonly<Record<Step, string>> = {
  pick: "Pick a developer",
  submit: "Send the work",
  rework: "Make the changes",
  review: "Check the work",
  payment: "Confirm payment",
  finish: "Close the job",
};

const usualSteps: readonly Step[] = [
  "pick",
  "submit",
  "review",
  "payment",
  "finish",
];

const reworkSteps: readonly Step[] = [
  "pick",
  "submit",
  "rework",
  "review",
  "payment",
  "finish",
];

const currentSteps: Readonly<Record<JobProgressState, Step>> = {
  picked: "submit",
  submitted: "review",
  "changes-requested": "rework",
  accepted: "payment",
  completed: "finish",
};

const positionNames: Readonly<Record<StepPosition, string>> = {
  done: "Done",
  current: "Not done, current step",
  upcoming: "Not done",
};

export function JobProgress({
  state,
  paymentConfirmed = false,
  unpaid = false,
  direct = false,
}: JobProgressProps) {
  const allSteps = state === "changes-requested" ? reworkSteps : usualSteps;
  const steps = unpaid
    ? allSteps.filter((step) => step !== "payment")
    : allSteps;
  const currentIndex = steps.indexOf(currentSteps[state]);
  const positionOf = (step: Step, index: number): StepPosition => {
    if (state === "completed") {
      return step === "payment" && !paymentConfirmed ? "upcoming" : "done";
    }
    if (index < currentIndex) {
      return "done";
    }
    return index === currentIndex ? "current" : "upcoming";
  };
  return (
    <ol className="steps" aria-label="Job progress">
      {steps.map((step, index) => {
        const position = positionOf(step, index);
        const current = index === currentIndex;
        return (
          <li
            key={step}
            className={`step step--${position}`}
            aria-current={current ? "step" : undefined}
          >
            <span className="step__lamp">
              {current ? (
                <Image
                  src="/brand/mark.webp"
                  width={38}
                  height={40}
                  alt=""
                  unoptimized
                />
              ) : null}
            </span>
            <Image
              className="step__mark"
              src={
                position === "done" ? "/brand/done.webp" : "/brand/todo.webp"
              }
              width={32}
              height={32}
              alt=""
              unoptimized
            />
            <span className="step__label">
              {state === "completed" && step === "finish"
                ? "Job closed"
                : direct && step === "pick"
                  ? "Send the job"
                  : stepLabels[step]}
            </span>
            <span className="visually-hidden">
              : {state === "completed" && current
                ? "Done, current step"
                : positionNames[position]}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
