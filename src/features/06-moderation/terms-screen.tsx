import "server-only";
import Link from "next/link";
import { PolicyPage, type PolicySection } from "./policy-page";

const sections: readonly PolicySection[] = [
  {
    heading: "Accounts",
    items: [
      "The name of this site is vend/r.",
      "You must be 18 or older.",
      "Each account is a vendor account or a developer account. You cannot change the type.",
      "Sign up needs an email address that you can read. The site does not check who you are.",
    ],
  },
  {
    heading: "Problems and jobs",
    items: [
      "A vendor posts a problem with a reward, or with no pay for an approved professor, and a \"done when\" statement. Developers apply. The vendor picks one developer.",
      "A problem is a work ticket. It has a number, a type, a priority, the current result, the expected result and \"done when\". A bug also has steps to reproduce it.",
      "After a developer applies, the vendor cannot change the reward, the \"done when\" statement or the expected result. The vendor can change the other fields while the problem is open.",
      "You cannot edit or remove an application.",
      "A vendor can also send a job to one developer from the public page of that developer. Only that developer can accept or refuse it. The vendor can withdraw it before an answer.",
      "Only that vendor, that developer and the site owner can see a sent job. Nobody can change it after it is sent. A sent job does not open again.",
      "The developer sends a link and notes. The vendor accepts the work or asks for changes.",
      "The site does not check the work.",
    ],
  },
  {
    heading: "Unpaid projects",
    items: [
      "Unpaid projects are for learning. They show as \"Unpaid, for experience\".",
      "Developers must be 18 or older.",
      "A vendor can ask to be a professor. Only the site owner can approve or remove a professor. The site owner does this by hand.",
      "Only an approved professor can post a job with no pay. It has no payment step. The job completes when the professor accepts the work.",
      "If the professor does not review submitted work in 14 days, the job completes.",
      "If the site owner removes a professor, the open unpaid jobs of that account close. Jobs that already have a developer continue.",
    ],
  },
  {
    heading: "Public pages",
    items: [
      "You can make a public page. It is off until you turn it on. You can turn it off again.",
      "When the page of a vendor is on, the open problems of that vendor are also public. Sent jobs are not.",
      "Write only data that you have the right to publish. Do not put a home address or other private data on a page if you do not want everyone to read it.",
      "You can add one logo and at most 6 photos. Use JPEG, PNG or WebP files.",
      "Add only images that you have the right to publish. Do not show a person who did not agree. Do not show private data, for example a home address or a document.",
      "The site owner can remove an image.",
    ],
  },
  {
    heading: "Payment",
    items: [
      "These rules apply to jobs with a reward.",
      "The site does not receive, hold or send money.",
      "The vendor pays the developer outside this site.",
      "The vendor and the developer each confirm the payment on the site. The site does not check that money moved.",
    ],
  },
  {
    heading: "Time limits",
    items: [
      "If the vendor does not review submitted work in 14 days, the site accepts the work.",
      "After acceptance, there are 14 days to confirm the payment. If one person does not confirm, or if neither person confirms, the job completes as \"Delivered, payment unconfirmed\".",
      "If the developer does not resubmit in 14 days after a change request, the vendor can cancel the job.",
    ],
  },
  {
    heading: "Cancellations and public records",
    items: [
      "The vendor can cancel a job before the developer submits work.",
      "A cancellation after submitted work stays on record. Signed-in users can see it.",
      "Signed-in users can see each completed job on the developer's profile. It shows the title, reward, vendor, date and payment state.",
      "The records of a sent job show \"Job sent to one developer\" and not its title.",
    ],
  },
  {
    heading: "Content and reports",
    items: [
      "Do not post spam, scams or offensive content.",
      "Do not put passwords or other secrets in problems, applications, notes or reports.",
      "You can report a problem, a person or an image. Open the problem, the profile or the public page, then select the report button. Only the site owner can read reports.",
    ],
  },
  {
    heading: "Limits for each 24 hours",
    items: [
      "A vendor can post 30 problems.",
      "A developer can send 30 applications.",
      "A vendor can send 10 jobs, and 3 of them to one developer. Sent jobs also count in the 30 problems.",
      "A vendor can pick 3 times for one problem and 30 times in total.",
      "An account can send 10 reports.",
      "A page owner can add 40 images.",
    ],
  },
  {
    heading: "Limits for each internet address",
    items: [
      "Sign in: 20 attempts in 10 minutes.",
      "Sign up, password reset and new confirmation email: 10 requests in one hour, all together.",
      "People who share one internet connection share these limits.",
    ],
  },
  {
    heading: "Operator and law",
    items: [
      "Travis Takushi operates this site, in the United States.",
      <>
        Contact: <a href="mailto:travistakushi@gmail.com">travistakushi@gmail.com</a>.
      </>,
      "The laws of the State of Washington, United States, apply to these terms.",
      <>
        To know what the site stores, read the{" "}
        <Link href="/privacy">privacy page</Link>.
      </>,
    ],
  },
];

export function TermsScreen() {
  return (
    <PolicyPage title="Terms of use" currentPath="/terms" sections={sections} />
  );
}
