import { expect, type Page } from "@playwright/test";
import {
  confirmEmail,
  emailLink,
  finishAccount,
  fitsViewport,
  heading,
  newPerson,
  signUp,
  test,
} from "./user";

function splitWords(page: Page): Promise<string[]> {
  return page.getByRole("banner").evaluate((header) =>
    [...header.querySelectorAll("a, button")].flatMap((control) => {
      const walker = document.createTreeWalker(control, NodeFilter.SHOW_TEXT);
      const split: string[] = [];
      for (let node = walker.nextNode(); node; node = walker.nextNode()) {
        for (const word of (node.nodeValue ?? "").matchAll(/\S+/g)) {
          const range = document.createRange();
          range.setStart(node, word.index);
          range.setEnd(node, word.index + word[0].length);
          const lines = [...range.getClientRects()].map(({ top }) => top);
          if (new Set(lines.map(Math.round)).size > 1) split.push(word[0]);
        }
      }
      return split;
    }),
  );
}

function overlappingControls(page: Page): Promise<string[]> {
  return page.getByRole("banner").evaluate((header) => {
    const controls = [...header.querySelectorAll("a, button")].map(
      (control) => ({
        name: control.textContent,
        box: control.getBoundingClientRect(),
      }),
    );
    return controls.flatMap((first, index) =>
      controls
        .slice(index + 1)
        .filter(
          ({ box }) =>
            Math.min(first.box.right, box.right) -
              Math.max(first.box.left, box.left) >
              1 &&
            Math.min(first.box.bottom, box.bottom) -
              Math.max(first.box.top, box.top) >
              1,
        )
        .map(({ name }) => `${first.name} and ${name}`),
    );
  });
}

test("the signed-in header fits a small phone", async ({ page }) => {
  const person = newPerson("developer");
  await page.setViewportSize({ width: 320, height: 640 });
  await signUp(page, person);
  await confirmEmail(page, await emailLink(person.email, "email"));
  await expect(heading(page, "Finish your account")).toBeVisible();
  await page.goto("/");
  for (const name of ["I need help", "I can help"]) {
    await expect(page.getByRole("link", { name })).toBeInViewport({ ratio: 1 });
  }

  await page.goto("/finish-account");
  await finishAccount(page, person);
  await page.addStyleTag({ content: "html { font-size: 200% }" });
  await fitsViewport(page);
  expect(await splitWords(page)).toEqual([]);
  expect(await overlappingControls(page)).toEqual([]);
});
