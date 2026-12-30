"use client";

import { AppShell, Button, Card, FormError } from "./ui";

export function ErrorScreen({ retry }: { readonly retry: () => void }) {
  return (
    <AppShell navigation={[{ href: "/", label: "Home" }]}>
      <Card title="Something went wrong" titleAs="h1">
        <FormError message="We could not complete that. Check your connection and try again." />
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
