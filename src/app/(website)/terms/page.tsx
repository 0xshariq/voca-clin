import {
  InfoCard,
  WebsiteLink,
  WebsitePage,
} from "@/features/website/website-page";

export const metadata = {
  title: "Terms of service | VocaClin",
  description:
    "The full terms of service are awaiting company and legal approval.",
  robots: { index: false, follow: true },
};
export default function Page() {
  return (
    <WebsitePage
      title="Terms of service"
      description="The full terms of service are awaiting company and legal approval."
    >
      <InfoCard title="Using VocaClin">
        <p>
          Creating an account does not enrol you in a course or grant access to
          an institution. Your available learning and assessments depend on your
          account permissions.
        </p>
        <p>
          Practice results describe activity within VocaClin. They do not
          establish an official examination score or a verified proficiency
          level.
        </p>
      </InfoCard>
      <WebsiteLink href="/contact">Ask about access</WebsiteLink>
    </WebsitePage>
  );
}
