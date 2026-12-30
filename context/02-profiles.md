# 02-profiles

One profile per account, created at signup, editable only by its owner. Row level security limits updates to the owner, and column grants limit them to display name, bio and website. Signed-in users can read profiles; visitors cannot. Nobody but the database can read the age confirmation time.

Public surface: `index.ts` (server only). Logic taking a client is in `profiles.ts`, input schemas in `schemas.ts`. Limits in the schemas match the table constraints.

Pages: `/profile`, `/profile/edit` and `/profiles/[accountId]`, built in `screens.tsx`. Signed-out visitors are redirected to `/sign-in`; an unknown account shows the not found page.
