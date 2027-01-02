# 10-directories

A signed-in developer sees a list of vendors at `/vendors`. A signed-in vendor sees a list of developers at `/developers`. An account that opens the other path goes to its own list. A visitor goes to `/sign-in`.

## Database rules

`list_directory(trade_filter, after_page)` is `security definer` and only `authenticated` can run it. It reads the account type of the caller and returns only pages of the other type that are on. An account that is not finished gets no rows. `anon` has no grant.

| Column | Value |
|---|---|
| `id` | public page id |
| `display_name`, `trade` | from the profile and the page |
| `summary` | first line of the story or about text, 160 characters at most |
| `professor` | true only for an approved professor |
| `image_*` | the logo, or the first photo, that has a file in Storage |

It returns 21 rows at most, the newest page first. The app shows 20 (`pageSize`). The cursor is a page id.

## Pages

A card has the image, the name, the trade, one line (the start of the first line of the story or about text) and the mark "Approved professor". A card with no image shows "No image". When the screen is too narrow for the text next to the image, as with large text, the text goes below the image. The trade filter is a dropdown with the trades of the listed account type.

A card image is `/images/[imageId]/card`, a smaller copy that `08-page-images` makes on each request, with the same access check as the full image.

The public surface is `index.ts` (server only). Logic that takes a client is in `directory.ts`. The card is `ProfileCard` in `shared/ui`.
