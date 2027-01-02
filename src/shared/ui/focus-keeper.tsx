"use client";

import { useEffect } from "react";

interface SentForm {
  readonly form: HTMLFormElement;
  readonly around: readonly HTMLElement[];
  busy: boolean;
}

const aroundSelector = "[data-focus-target]";
const resultSelector = '[data-focus-target="result"]';

function targetsAround(form: HTMLFormElement): readonly HTMLElement[] {
  const found: HTMLElement[] = [];
  for (let node = form.parentElement; node; node = node.parentElement) {
    if (node.matches(aroundSelector)) {
      found.push(node);
    }
  }
  return found;
}

function replacement(around: readonly HTMLElement[]): HTMLElement | null {
  return (
    around.find((element) => element.isConnected) ??
    document.querySelector<HTMLElement>(`main ${resultSelector}`) ??
    document.querySelector<HTMLElement>("main h1") ??
    document.querySelector<HTMLElement>("main")
  );
}

function moveFocus(element: HTMLElement) {
  if (!element.hasAttribute("tabindex")) {
    element.tabIndex = -1;
  }
  element.focus();
}

export function FocusKeeper() {
  useEffect(() => {
    let sent: SentForm | null = null;

    function remember({ target }: Event) {
      sent =
        target instanceof HTMLFormElement
          ? { form: target, around: targetsAround(target), busy: false }
          : null;
    }

    function forget() {
      sent = null;
    }

    function forgetOnLink({ target }: Event) {
      if (target instanceof Element && target.closest("a")) {
        forget();
      }
    }

    function settle() {
      if (!sent) {
        return;
      }
      const { form, around } = sent;
      const active = document.activeElement;
      const lost = active === null || active === document.body;
      if (!form.isConnected) {
        const next = replacement(around);
        if (next) {
          forget();
          if (lost) {
            moveFocus(next);
          }
        }
        return;
      }
      const busy = form.querySelector('[aria-busy="true"]') !== null;
      if (sent.busy && !busy) {
        const invalid = form.querySelector<HTMLElement>(
          '[aria-invalid="true"]',
        );
        if (invalid && (lost || form.contains(active))) {
          invalid.focus();
        }
      }
      sent.busy = busy;
    }

    const observer = new MutationObserver(settle);
    observer.observe(document.body, {
      subtree: true,
      childList: true,
      attributeFilter: ["aria-busy", "aria-invalid"],
    });
    document.addEventListener("submit", remember, true);
    document.addEventListener("click", forgetOnLink, true);
    window.addEventListener("popstate", forget);
    return () => {
      observer.disconnect();
      document.removeEventListener("submit", remember, true);
      document.removeEventListener("click", forgetOnLink, true);
      window.removeEventListener("popstate", forget);
    };
  }, []);
  return null;
}
