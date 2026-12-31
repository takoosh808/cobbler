# 02-profiles

Each account has one profile. Account completion creates it, and only its owner can edit it. Row level security lets only the owner update it. Column grants limit updates to display name, bio and website. Accounts with a profile can read profiles. Visitors and unfinished accounts cannot. A public page that is on shows the display name of its owner to everyone (`07-public-pages`). Only the database can read the time of the age confirmation.

The public surface is `index.ts` (server only). Logic that takes a client is in `profiles.ts`. Input schemas are in `schemas.ts`. The limits in the schemas agree with the table constraints.

Names refuse these characters: control, invisible, direction-override and private-use. Bios also refuse them, but bios accept tabs and line breaks. A name needs at least one character that is not a space or combining mark. The list is in `characters.ts`, and the migrations contain a copy. Change both.

Bios, problem text and application messages accept the emoji selector U+FE0F. They also accept the joiners U+200D and U+200C. These characters must come immediately after a visible character. The code uses `withoutJoiners`, and the database uses the same `regexp_replace`. Display names do not accept these characters.

A website link must use https and a domain name, with no user name or password. The app stores the link in normal form. It refuses internationalised (punycode) domains.

The pages are `/profile`, `/profile/edit` and `/profiles/[accountId]`, from `screens.tsx`. `05-delivery` renders the two profile routes and passes `history`. This adds completed jobs below the profile of a developer. The app redirects signed-out visitors to `/sign-in`. An unknown account shows the not found page.
