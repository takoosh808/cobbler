import { describe, expect, it } from "vitest";
import { member, runSql } from "./stack";

const helpers = `
create function pg_temp.act_as(account uuid) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object(
    'sub', account,
    'role', 'authenticated',
    'session_id', (select id from auth.sessions where user_id = account limit 1)
  )::text, true);
$$;

create function pg_temp.post(recipient uuid default null) returns uuid language sql as $$
  insert into public.problems
    (title, description, done_when, reward_usd, category, type, priority, expected_result, sent_to)
  values ('Fix', 'Broken.', 'Works.', 50, 'website', 'task', 'normal', 'It works.', recipient)
  returning id;
$$;

create function pg_temp.pick(vendor uuid, developer uuid, problem uuid) returns uuid language plpgsql as $$
begin
  insert into public.applications (problem_id, developer_id, message, terms_version)
  values (problem, developer, 'Me.', 1)
  on conflict do nothing;
  perform pg_temp.act_as(vendor);
  return (public.pick_developer(problem, developer)).id;
end;
$$;

create function pg_temp.finish(vendor uuid, developer uuid, job uuid) returns void language plpgsql as $$
begin
  perform pg_temp.act_as(developer);
  perform public.submit_work(job, 0, 'https://example.com/fix', 'Fixed.');
  perform pg_temp.act_as(vendor);
  perform public.accept_work(job, 1);
  perform public.confirm_payment(job);
  perform pg_temp.act_as(developer);
  perform public.confirm_payment(job);
  perform pg_temp.act_as(vendor);
end;
$$;

create temporary table before on commit drop as select * from site_owner.pilot_counts;

create function pg_temp.added() returns text language sql as $$
  select concat_ws('|',
    now.jobs_with_developer - before.jobs_with_developer,
    now.completed_jobs - before.completed_jobs,
    now.vendor_pages - before.vendor_pages,
    now.developer_pages - before.developer_pages)
  from site_owner.pilot_counts as now, before;
$$;
`;

const scenario = (vendor: string, developer: string, hidden: string) => `
begin isolation level repeatable read;
${helpers}
insert into public.public_pages (account_id, kind, trade, story, goods, address, opening_hours, is_public)
values ('${vendor}', 'business', 'food', 'Bread.', 'Bread.', '12 Elm Street', 'Daily.', true);
insert into public.public_pages (account_id, kind, trade, about, start_price_usd, is_public)
values
  ('${developer}', 'developer', 'data', 'Data.', 40, true),
  ('${hidden}', 'developer', 'data', 'Data.', 40, false);

do $$
declare
  vendor uuid := '${vendor}';
  developer uuid := '${developer}';
  other uuid := '${hidden}';
  problem uuid;
  job uuid;
begin
  perform pg_temp.act_as(vendor);
  perform pg_temp.post();

  perform pg_temp.pick(vendor, developer, pg_temp.post());

  job := pg_temp.pick(vendor, developer, pg_temp.post());
  perform public.cancel_job(job);

  problem := pg_temp.post();
  job := pg_temp.pick(vendor, developer, problem);
  perform public.cancel_job(job);
  perform pg_temp.finish(vendor, other, pg_temp.pick(vendor, other, problem));

  problem := pg_temp.post(developer);
  perform pg_temp.act_as(developer);
  job := (public.accept_direct_job(problem)).id;
  perform pg_temp.finish(vendor, developer, job);
end;
$$;

select pg_temp.added();
delete from auth.users where id = '${hidden}';
select pg_temp.added();
delete from auth.users where id = '${developer}';
select pg_temp.added();
delete from auth.users where id = '${vendor}';
select pg_temp.added();
rollback;
`;

describe("the pilot counts", () => {
  it("count each job once, also after accounts are deleted", async () => {
    const [vendor, developer, other] = await Promise.all([
      member("business"),
      member("developer"),
      member("developer"),
    ]);
    const counted = runSql(scenario(vendor.id, developer.id, other.id))
      .split("\n")
      .filter((line) => line.includes("|"));
    expect(counted).toEqual([
      "4|2|1|1",
      "4|2|1|1",
      "4|2|1|0",
      "4|2|0|0",
    ]);
  });

  it.each(["anon", "authenticated", "service_role"])(
    "are closed to the %s role",
    (role) => {
      expect(() =>
        runSql(`set role ${role}; select * from site_owner.pilot_counts;`),
      ).toThrow(/permission denied/);
    },
  );
});
