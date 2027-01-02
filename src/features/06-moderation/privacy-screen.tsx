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
      "The business type or type of work that you select at account setup. Only you can read it.",
      "Public page of a vendor: trade, story, goods, address and opening hours.",
      "Public page of a developer: trade, about text and start price.",
      "The descriptions that you give to photos. A developer gives each new photo a description.",
      "Logo and photos of your public page: one logo and at most 6 photos. Your browser makes them smaller. The site removes location data and other camera data from the files before it keeps them. The site cannot remove what you can see in a picture.",
      "If your public page is on or off.",
      "Problems with their ticket fields, applications and messages in applications.",
      "Jobs that a vendor sends to one developer, and if that developer accepts or refuses.",
      "If you ask to be a professor: your text, the time of the request and the time of approval.",
      "Jobs: the link to the work, notes, change requests, payment confirmations and dates.",
      "Records of completed jobs, and of cancellations after submitted work.",
      "Reports that you send, with the reason and your text.",
    ],
  },
  {
    heading: "Who can see it",
    items: [
      "Signed-in users with a finished account can see profiles, problems, completed jobs and cancellation records.",
      "A job that a vendor sends to one developer is different. Only that vendor, that developer and the site owner can see it. Its completed job record and its cancellation record show to signed-in users like other records, but without its title or a link to it.",
      "A public page is off until its owner turns it on. When it is on, anyone can see it, also without an account. It shows your display name, vendor or developer, and the data of the page. Signed-in users can also connect it to your profile.",
      "When the page is on, signed-in users of the other account type also see it in a list: your display name, trade, the first line of your story or about text, your logo or first photo with its description, and for a vendor, whether you are an approved professor.",
      "The logo and photos follow the page. When the page is on, anyone can see and copy them. When it is off, only you and the site owner can see them.",
      "When the page of a vendor is on, anyone can also see the open problems of that vendor: ticket number, title, type, priority, current result or description, steps to reproduce, expected result, \"done when\" statement, technology, link, reward or no pay, and category. This includes problems posted before the page was on.",
      "Only you and the site owner can see your professor request. Anyone who can see an unpaid job can tell that its vendor was an approved professor.",
      "Search engines can read and copy what is public. When you turn a page off, the site stops showing it, but copies that other people made can stay.",
      "Visitors without an account cannot see your bio, website, applications, jobs or records on this site.",
      "Only the developer and the vendor of the problem can see an application.",
      "Only the vendor and the developer of a job can see its link, notes and change requests.",
      "No user account can read reports.",
      "The site does not show your email address to other users.",
      "The site owner can see all stored data, and also reports.",
    ],
  },
  {
    heading: "Cookies and limits",
    items: [
      "The site uses cookies to sign you in and to keep you signed in. The site code adds no advertising or analytics cookies.",
      "To stop abuse, the site counts your recent problems, applications, picks, sent jobs and reports.",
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
      "Supabase keeps the database and the images, and does sign-in.",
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
      "You can edit your public page and turn it off. The site keeps its data when it is off.",
      "You can remove your logo and photos. A removed image stops showing at once. The site then deletes the file, usually in a few minutes. This also applies when the site owner deletes your page or account.",
      "The site has no button to delete your account or your reports.",
      "If the site owner deletes an account, the site deletes its sign-in data, profile, public page, images, problems, applications and jobs. This includes jobs that other accounts sent to that account.",
      "Completed job records stay, with both display names, the job title, the reward, the date and the payment state. Work that a vendor accepted also stays on record when the vendor account is deleted.",
      "Cancellation records stay, with the vendor name and the job title. Reports stay, with the display names, the reason, your text and a copy of the reported text. A report about an image keeps the file name and the description, not the image.",
      "Logs and backups of the services can also keep data after the deletion, for example your email address and IP address. Each service sets how long it keeps them.",
      "A completed job record keeps both display names from the time of completion. A cancellation record keeps the vendor name from the time of cancellation. A new display name does not change these records.",
      "You can ask the site owner to remove your name from completed job records, cancellation records and reports.",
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
