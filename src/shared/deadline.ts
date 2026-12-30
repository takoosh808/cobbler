import { fail, type Result, type Unavailable } from "./index";

export const operationDeadlineMs = 10_000;

export async function withDeadline<Value, Failure>(
  operation: Promise<Result<Value, Failure>>,
  deadlineMs: number = operationDeadlineMs,
): Promise<Result<Value, Failure | Unavailable>> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const expired = new Promise<Result<never, Unavailable>>((resolve) => {
    timer = setTimeout(() => {
      resolve(fail({ code: "unavailable" }));
    }, deadlineMs);
  });
  try {
    return await Promise.race([operation, expired]);
  } finally {
    clearTimeout(timer);
  }
}
