# 02-profiles

One profile per account, created when the account is completed, editable only by its owner. Row level security limits updates to the owner, and column grants limit them to display name, bio and website. Accounts with a profile can read profiles; visitors and unfinished accounts cannot. Nobody but the database can read the age confirmation time.

Public surface: `index.ts` (server only). Logic taking a client is in `profiles.ts`, input schemas in `schemas.ts`. Limits in the schemas match the table constraints.

Names reject control, invisible and direction-override characters and private-use characters (bios allow tabs and line breaks), and names need at least one character that is not a space or combining mark. The list is in `characters.ts` and repeated in the migrations; change both. Bios, problem text and application messages also accept the emoji selector U+FE0F and the joiners U+200D and U+200C directly after a visible character (`withoutJoiners`, and the same `regexp_replace` in the database); display names do not. Website links must be https to a domain name with no user name or password, and are stored in normal form. Internationalised (punycode) domains are refused.

Pages: `/profile`, `/profile/edit` and `/profiles/[accountId]`, built in `screens.tsx`. `05-delivery` renders the two profile routes and passes `history`, which adds completed jobs under a developer's profile. Signed-out visitors are redirected to `/sign-in`; an unknown account shows the not found page.
