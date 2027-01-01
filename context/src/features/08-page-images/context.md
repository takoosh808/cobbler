# Upload, serve or remove images

Read the [feature guide](../../../08-page-images.md) and trace [the route](../../../../app/images/%5BimageId%5D/route.ts) through [index.ts](../../../../src/features/08-page-images/index.ts) to [serve.ts](../../../../src/features/08-page-images/serve.ts).

Follow the GET handler to the visibility check. For uploads, inspect byte validation before storage and verify removal.

## Check

Run `npm run test:db` for [page-images.test.ts](../../../../tests/db/page-images.test.ts).

[Task index](../../../context.md)
