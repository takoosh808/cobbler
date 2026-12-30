import type { Id } from "../../shared";

export interface Reward {
  readonly amountCents: number;
  readonly currency: "USD";
}

export interface Problem {
  readonly id: Id<"problem">;
  readonly businessId: Id<"account">;
  readonly title: string;
  readonly doneWhen: string;
  readonly reward: Reward;
  readonly status: "open" | "closed";
}
