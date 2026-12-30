export const allowedNames = [
  "José Núñez",
  "李 小龙",
  "أمل",
  "Sam 🛠",
  "O'Brien-Smith Jr.",
];

export const goodLinks = [
  "https://example.com",
  "https://sub.example.co.uk:8443/a?b=c#d",
  "https://EXAMPLE.com/Path",
  "https://example.com:443/é",
];

export const badLinks = [
  "https://",
  "https:///path",
  "https://localhost",
  "https://127.0.0.1",
  "https://[::1]/",
  "https://user@example.com",
  "https://user:secret@example.com/",
  "https://exa mple.com",
  "https://EXAMPLE.com:abc",
  "https://exa_mple.com",
  "https://-example.com",
  "https://example-.com",
  "https://example..com",
  "https://example.com.",
  "https://example.123",
  "https://xn--a.com",
  "https://example.com:65536",
  "https://example.com/\u202e",
  "https://%zz.com",
  `https://example.com/${"a".repeat(181)}`,
  "http://example.com",
  "javascript:alert(1)",
];
