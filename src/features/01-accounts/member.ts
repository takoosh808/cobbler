import "server-only";
import { redirect } from "next/navigation";
import type { Account } from "./auth";
import { getViewer } from "./viewer";

export async function getMember(): Promise<Account | null> {
  const viewer = await getViewer();
  switch (viewer.state) {
    case "member":
      return viewer.account;
    case "visitor":
      return redirect("/sign-in");
    case "unfinished":
      return redirect("/finish-account");
    case "unconfigured":
    case "unavailable":
      return null;
  }
}
