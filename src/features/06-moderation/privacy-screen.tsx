import "server-only";
import { PolicyPage, type PolicySection } from "./policy-page";

const sections: readonly PolicySection[] = [
  {
    heading: "Account data",
    items: [
      "Your email address.",
      "A scrambled form (hash) of your password. The site cannot show your password.",
      "The time when you confirmed that you are 18 or older.",
      "Sign-in records. These can include an IP address and data about the software that connects.",
    ],
  },
  {
    heading: "Data that you add",
    items: [
      "Your account type, display name, bio and website.",
      "Problems, applications and messages in applications.",
      "Jobs: the link to the work, notes, change requests, payment confirmations and dates.",
      "Records of completed jobs, and of cancellations after submitted work.",
      "Reports that you send, with the reason and your text.",
    ],
  },
  {
    heading: "Who can see it",
    items: [
      "Signed-in users with a finished account can see profiles, problems, completed jobs and cancellation records.",
      "Only the developer and the business of the problem can see an application.",
      "Only the business and the developer of a job can see its link, notes and change requests.",
      "No user account can read reports.",
      "The site does not show your email address to other users.",
      "The site owner can see all stored data, and also reports.",
    ],
  },
  {
    heading: "Cookies and limits",
    items: [
      "The site uses cookies to sign you in and to keep you signed in. The site code adds no advertising or analytics cookies.",
      "To stop abuse, the site counts your recent problems, applications, picks and reports.",
      "To stop abuse of sign up, sign in and email requests, the site keeps your IP address and the time of each request. It deletes them after about one hour.",
      "The login service limits sign-in and email requests. For email links and to keep you signed in, the site can send your IP address to the login service.",
      "Sign up, sign in and email request forms have a security check from Cloudflare (Turnstile). Your browser connects to Cloudflare, which gets your IP address and data about your browser to tell people from programs. The login service asks Cloudflare if the check passed.",
      "Cloudflare also uses this data for its own purpose: to make its detection of programs better.",
      <>
        Read the{" "}
        <a href="https://www.cloudflare.com/turnstile-privacy-policy/">
          Cloudflare Turnstile privacy addendum
        </a>
        .
      </>,
    ],
  },
  {
    heading: "Services that process data",
    items: [
      "Vercel hosts the site.",
      "Supabase keeps the database and does sign-in.",
      "Cloudflare does the security check on the account forms.",
      "Gmail, from Google, sends the account emails. Google gets your email address and the message.",
      "These services can keep their own technical records, for example IP addresses.",
    ],
  },
  {
    heading: "How long data stays",
    items: [
      "The site does not delete the data that you add after a set time.",
      "You can edit your profile. You can close a problem, but you cannot delete it.",
      "The site has no button to delete your account or your reports.",
      "If the site owner deletes an account, the site deletes its sign-in data, profile, problems, applications and jobs.",
      "Completed job records stay, with both display names, the job title, the reward, the date and the payment state. Work that a business accepted also stays on record when the business account is deleted.",
      "Cancellation records stay, with the business name and the job title. Reports stay, with the display names, the reason, your text and a copy of the reported text.",
      "Logs and backups of the services can also keep data after the deletion, for example your email address and IP address. Each service sets how long it keeps them.",
      "You can ask the site owner to remove your name from the records that stay.",
      <>
        For questions, or to see or delete your data, write to Travis Takushi at{" "}
        <a href="mailto:travistakushi@gmail.com">travistakushi@gmail.com</a>.
      </>,
    ],
  },
];

export function PrivacyScreen() {
  return (
    <PolicyPage title="Privacy" currentPath="/privacy" sections={sections} />
  );
}
