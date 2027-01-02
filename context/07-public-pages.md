# 07-public-pages

A vendor or a developer can have one public page. The page of a vendor has a trade, story, goods, address and opening hours. The page of a developer has a trade, about text and start price (1 to 100000 US dollars). All fields are necessary. The trade is an enum, and each role has its own list (`schemas.ts`). The limits agree with the constraints of `public.public_pages`. Change both. Text uses the `paragraph_text` rules.

A page is off until its owner turns it on. The owner can turn it off again. A trigger copies the role of the account into `kind`, and a constraint makes sure that the fields agree with it.

An open job is an open problem of a vendor whose page is on. It includes problems posted before the page was on.

## What a visitor can read

`anon` has no grant on a table. It can run only these three functions and the two image functions of `08-page-images`. They are `security definer` and return only the columns in this table. A page that is off and an unknown id give the same empty answer.

| Function | Columns |
|---|---|
| `read_public_page` | page id, display name, kind, trade, story, goods, address, opening hours, about, start price |
| `list_public_jobs` (21 rows at most) | problem id, ticket number, title, first 201 characters of the description, reward, category, type, priority |
| `read_public_job` | problem id, page id, display name, ticket number, title, description, "done when", reward, category, type, priority, expected result, steps to reproduce, technology, link |

The page id is random and is not the account id. No function lists pages. The cursor of the job list is a problem id, so it does not show how many problems the site has. Do not give `anon` a new grant without a change to the privacy page and to `tests/db/public-pages.test.ts`.

Members can select `public_pages` rows that are on, and their own row. Members can thus connect a page to an account. The profile page and the report button use this.

## Pages

| Path | Content |
|---|---|
| `/neighbors/[pageId]` | the public page and, for a vendor, its open jobs |
| `/open-jobs/[jobId]` | one open job |
| `/profile/public-page` | the form of the owner and the switch |

The first two are made on the server and have a title and a description. They are not cached, so a page that is turned off stops at once. A signed-in member can report the person or the problem there.

`member-links.tsx` gives the link on a profile and the notice on the problem forms. Both show nothing if the database does not answer. Thus the old pages work before the migration is on the hosted database.

A report about a person also keeps a copy of the text of the public page.

On the page of a developer, a signed-in vendor has the link "Send a job" (`11-direct-jobs`).

A page also shows its logo and photos (`08-page-images`).

## Turn off a page as the owner of the site

Run `update public.public_pages set is_public = false where id = '<page id>';` in the SQL editor. The account can turn it on again. To clear its text or to delete the account, see `context/06-moderation.md`.
