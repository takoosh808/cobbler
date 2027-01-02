import { formText } from "../../shared/form-data";

function ticketValues(formData: FormData) {
  return {
    type: formText(formData, "type"),
    priority: formText(formData, "priority"),
    expectedResult: formText(formData, "expectedResult"),
    stepsToReproduce: formText(formData, "stepsToReproduce"),
    technology: formText(formData, "technology"),
    link: formText(formData, "link"),
  };
}

export function readProblemValues(formData: FormData) {
  return {
    title: formText(formData, "title"),
    description: formText(formData, "description"),
    doneWhen: formText(formData, "doneWhen"),
    rewardUsd: formData.has("unpaid")
      ? null
      : formText(formData, "rewardUsd"),
    category: formText(formData, "category"),
    ...(formData.has("type") && ticketValues(formData)),
  };
}

export const problemFieldNames = [
  "title",
  "type",
  "priority",
  "description",
  "stepsToReproduce",
  "expectedResult",
  "doneWhen",
  "technology",
  "link",
  "unpaid",
  "rewardUsd",
  "category",
] as const;
