import { describe, expect, it } from "vitest";
import {
  listApplicantsWith,
  listOwnApplicationsWith,
} from "../../src/features/04-applications/applications";
import { member, runSql } from "./stack";

function seed(business: string, developer: string): string {
  return runSql(`
    create temporary table posted as
    with made as (
      insert into public.problems (business_id, title, description, done_when, reward_usd, category)
      select '${business}', 'Paged', 'Paged', 'Paged', 1, 'other' from generate_series(1, 21)
      returning id, ordinal
    ) select * from made;
    create temporary table others as
      select gen_random_uuid() as id from generate_series(1, 20);
    insert into auth.users (id) select id from others;
    insert into public.profiles (id, role, display_name) select id, 'developer', 'Other' from others;
    insert into public.applications (problem_id, developer_id, message, terms_version)
      select id, '${developer}', 'Mine', 1 from posted order by ordinal;
    insert into public.applications (problem_id, developer_id, message, terms_version)
      select (select id from posted order by ordinal limit 1), id, 'Theirs', 1 from others;
    select id from posted order by ordinal limit 1;`);
}

describe("application lists", () => {
  it("continue after the first page for both sides", async () => {
    const [business, developer] = await Promise.all([
      member("business"),
      member("developer"),
    ]);
    const crowded = seed(business.id, developer.id);

    const mine = await listOwnApplicationsWith(developer.client, {});
    if (!mine.ok || mine.value.next === null) {
      throw new Error("Expected a second page of applications");
    }
    expect(mine.value.items).toHaveLength(20);
    expect(
      await listOwnApplicationsWith(developer.client, {
        after: mine.value.next,
      }),
    ).toMatchObject({
      value: { items: [{ problemId: { value: crowded } }], next: null },
    });

    const applicants = await listApplicantsWith(business.client, crowded, {});
    if (!applicants.ok || applicants.value.next === null) {
      throw new Error("Expected a second page of applicants");
    }
    expect(applicants.value.items).toHaveLength(20);
    expect(
      await listApplicantsWith(business.client, crowded, {
        after: applicants.value.next,
      }),
    ).toMatchObject({
      value: { items: [{ message: "Mine" }], next: null },
    });
  });
});
