import "server-only";
import { redirect } from "next/navigation";
import { Card } from "../../shared/ui";
import { ProfessorForm } from "./professor-form";
import { professorLimits } from "./schemas";
import { getProfessorStatus } from "./server";

export async function ProfessorSection() {
  const result = await getProfessorStatus();
  if (!result.ok) {
    return result.error.code === "unauthenticated" ? (
      redirect("/sign-in")
    ) : (
      <Card title="Professor">
        <p>We could not load your professor status. Reload the page.</p>
      </Card>
    );
  }
  return (
    <Card title="Professor" focusTarget="around">
      {result.value === "approved" ? (
        <p>
          You are an approved professor. You can post a job with no pay, for
          learning.
        </p>
      ) : result.value === "waiting" ? (
        <p>You asked to be a professor. The site owner has not approved it.</p>
      ) : (
        <>
          <p>
            An approved professor can post a job with no pay, for learning. The
            site owner decides.
          </p>
          <ProfessorForm maxLength={professorLimits.details} />
        </>
      )}
    </Card>
  );
}
