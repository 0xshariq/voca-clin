import {
  InfoCard,
  WebsiteLink,
  WebsitePage,
} from "@/features/website/website-page";

export const metadata = {
  title: "Privacy policy | VocaClin",
  description:
    "The full privacy policy is awaiting company and legal approval.",
  robots: { index: false, follow: true },
};
export default function Page() {
  return (
    <WebsitePage
      title="Privacy policy"
      description="The full privacy policy is awaiting company and legal approval."
    >
      <InfoCard title="Institutional enquiries">
        <p>
          We use your organisation details, contact information and message to
          respond to your enquiry. Please leave out patient and learner
          information.
        </p>
      </InfoCard>
      <InfoCard title="Your account and data">
        <p>
          Sign in to request access to your data, a correction, an export,
          consent withdrawal, account closure or erasure. You can also submit a
          grievance.
        </p>
        <WebsiteLink href="/learn/settings/privacy">
          Open privacy requests
        </WebsiteLink>
      </InfoCard>
      <WebsiteLink href="/contact">Contact us</WebsiteLink>
    </WebsitePage>
  );
}
