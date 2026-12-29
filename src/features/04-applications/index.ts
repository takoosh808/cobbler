import type { Id } from "../../shared";

export interface Application {
  readonly id: Id<"application">;
  readonly problemId: Id<"problem">;
  readonly developerId: Id<"account">;
  readonly pitch: string;
}
