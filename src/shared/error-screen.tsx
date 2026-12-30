"use client";

import { AppShell, Button, Card, FormError } from "./ui";

export function ErrorScreen({ retry }: { readonly retry: () => void }) {
  return (
    <AppShell navigation={[{ href: "/", label: "Home" }]}>
      <Card title="An error occurred" titleAs="h1">
        <FormError message="We could not complete that operation. Make sure that you have a connection. Then try again." />
        <Button
          onClick={() => {
            retry();
          }}
        >
          Try again
        </Button>
      </Card>
    </AppShell>
  );
}
