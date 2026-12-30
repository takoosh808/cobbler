"use client";

import Script from "next/script";
import { useEffect, useRef, useState } from "react";
import { z } from "zod";
import { FormError } from "../../shared/ui";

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

const problems = {
  expired: "The security check expired. Complete it again.",
  failed:
    "The security check did not work. Wait for it to try again, or reload the page.",
  blocked:
    "The security check did not load. Check your connection and your content blocker, then reload the page.",
} as const;

export function SecurityCheck({
  siteKey,
  attempt,
}: {
  readonly siteKey: string;
  readonly attempt: object;
}) {
  const container = useRef<HTMLDivElement>(null);
  const widget = useRef<string | undefined>(undefined);
  const [loaded, setLoaded] = useState(false);
  const [problem, setProblem] = useState<keyof typeof problems | null>(null);

  useEffect(() => {
    const api = loadedTurnstile();
    if (!loaded || !api || !container.current) {
      return undefined;
    }
    const id = api.render(container.current, {
      sitekey: siteKey,
      theme: "light",
      size:
        container.current.clientWidth < flexibleMinimumWidth
          ? "compact"
          : "flexible",
      callback: () => {
        setProblem(null);
      },
      "expired-callback": () => {
        setProblem("expired");
      },
      "timeout-callback": () => {
        setProblem("expired");
      },
      "error-callback": () => {
        setProblem("failed");
        return true;
      },
    });
    widget.current = id;
    return () => {
      widget.current = undefined;
      if (id !== undefined) {
        api.remove(id);
      }
    };
  }, [loaded, siteKey]);

  useEffect(() => {
    if (widget.current !== undefined) {
      loadedTurnstile()?.reset(widget.current);
    }
  }, [attempt]);

  return (
    <div role="group" aria-label="Security check">
      <Script
        id="turnstile"
        src={source}
        onReady={() => {
          setLoaded(true);
        }}
        onError={() => {
          setProblem("blocked");
        }}
      />
      <div ref={container} className="security-check" />
      <FormError message={problem === null ? undefined : problems[problem]} />
      <noscript>
        <p>Turn on JavaScript. This form needs it for the security check.</p>
      </noscript>
    </div>
  );
}
