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

export const joinedText = [
  "Broken \u2764\ufe0f \u26a0\ufe0f",
  "\u{1f468}\u200d\u{1f469}\u200d\u{1f467}",
  "\u{1f3f3}\ufe0f\u200d\u{1f308}",
  "\u0645\u06cc\u200c\u062e\u0648\u0627\u0647\u0645",
  "\u0915\u094d\u200d\u0937",
];

export const strayJoiners = [
  "\u200d",
  "a \u200d",
  "a\u200d\u200d",
  "a\ufe0f\ufe0f",
  "\u202e\u200da",
  "\u200b\ufe0fa",
  "\u0301\u200c",
];

export const captchaToken = "XXXX.DUMMY.TOKEN.XXXX";
