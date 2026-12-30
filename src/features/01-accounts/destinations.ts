export const emailLinkDestinations = {
  email: "/finish-account",
  recovery: "/reset-password",
  failed: "/link-error",
  sessionEnded: "/forgot-password?reason=session-ended",
} as const;
