"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { z } from "zod";
import { FormError } from "../../shared/ui";
import { createScriptLoader } from "./script-loader";

interface Turnstile {
  readonly render: (
    container: HTMLElement,
    options: {
      readonly sitekey: string;
      readonly theme: "light";
      readonly size: "flexible" | "compact";
      readonly callback: () => void;
      readonly "expired-callback": () => void;
      readonly "timeout-callback": () => void;
      readonly "error-callback": () => boolean;
      readonly "before-interactive-callback": () => void;
    },
  ) => string | undefined;
  readonly reset: (widget: string) => void;
  readonly remove: (widget: string) => void;
}

const turnstile = z.custom<Turnstile>(
  (value) =>
    typeof value === "object" &&
    value !== null &&
    ["render", "reset", "remove"].every(
      (name) => typeof Reflect.get(value, name) === "function",
    ),
);

function loadedTurnstile(): Turnstile | undefined {
  return turnstile.safeParse(Reflect.get(globalThis, "turnstile")).data;
}

const source =
  "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

const flexibleMinimumWidth = 300;
const scriptTimeoutMs = 10_000;
const answerTimeoutMs = 15_000;

const loadScript = createScriptLoader(
  ({ load, error }) => {
    const script = document.createElement("script");
    script.src = source;
    script.async = true;
    script.addEventListener("load", load);
    script.addEventListener("error", error);
    document.head.append(script);
    return () => {
      script.remove();
    };
  },
  loadedTurnstile,
  scriptTimeoutMs,
);

const problems = {
  expired: "The security check expired. Complete it again.",
  failed:
    "The security check did not work. Wait for it to try again, or reload the page.",
  blocked:
    "The security check did not load, so you cannot send this form. Check your connection and your content blocker, then reload the page.",
  silent:
    "The security check did not answer, so you cannot send this form. Wait a moment, or reload the page.",
} as const;

export function SecurityCheck({
  siteKey,
  attempt,
  onBlocked,
}: {
  readonly siteKey: string;
  readonly attempt: object;
  readonly onBlocked: (blocked: boolean) => void;
}) {
  const container = useRef<HTMLDivElement>(null);
  const widget = useRef<string | undefined>(undefined);
  const watchdog = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [problem, setProblem] = useState<keyof typeof problems | null>(null);

  const answered = useCallback((next: keyof typeof problems | null) => {
    clearTimeout(watchdog.current);
    setProblem(next);
  }, []);

  const awaitAnswer = useCallback(() => {
    clearTimeout(watchdog.current);
    watchdog.current = setTimeout(() => {
      setProblem("silent");
    }, answerTimeoutMs);
  }, []);

  useEffect(() => {
    let mounted = true;
    let remove: (() => void) | undefined;
    void loadScript().then((api) => {
      if (!mounted || !container.current) {
        return;
      }
      if (!api) {
        setProblem("blocked");
        return;
      }
      awaitAnswer();
      const id = api.render(container.current, {
        sitekey: siteKey,
        theme: "light",
        size:
          container.current.clientWidth < flexibleMinimumWidth
            ? "compact"
            : "flexible",
        callback: () => {
          answered(null);
        },
        "expired-callback": () => {
          answered("expired");
        },
        "timeout-callback": () => {
          answered("expired");
        },
        "error-callback": () => {
          answered("failed");
          return true;
        },
        "before-interactive-callback": () => {
          answered(null);
        },
      });
      if (id === undefined) {
        answered("blocked");
        return;
      }
      widget.current = id;
      remove = () => {
        api.remove(id);
      };
    });
    return () => {
      mounted = false;
      clearTimeout(watchdog.current);
      widget.current = undefined;
      remove?.();
    };
  }, [siteKey, answered, awaitAnswer]);

  useEffect(() => {
    if (widget.current !== undefined) {
      awaitAnswer();
      loadedTurnstile()?.reset(widget.current);
    }
  }, [attempt, awaitAnswer]);

  useEffect(() => {
    onBlocked(problem === "blocked" || problem === "silent");
  }, [problem, onBlocked]);

  return (
    <div role="group" aria-label="Security check" className="security-check-area">
      <div ref={container} className="security-check" />
      <FormError message={problem === null ? undefined : problems[problem]} />
      <noscript>
        <p>Turn on JavaScript. This form needs it for the security check.</p>
      </noscript>
    </div>
  );
}
