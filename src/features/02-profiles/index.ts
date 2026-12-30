import type { Id } from "../../shared";

export type Profile =
  | {
      readonly role: "business";
      readonly accountId: Id<"account">;
      readonly businessName: string;
    }
  | {
      readonly role: "developer";
      readonly accountId: Id<"account">;
      readonly displayName: string;
    };
