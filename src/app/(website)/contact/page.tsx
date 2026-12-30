import {
  InfoCard,
  WebsiteLink,
  WebsitePage,
} from "@/features/website/website-page";

export const metadata = {
  title: "Contact us | VocaClin",
  description:
    "Choose the right contact for your question. Please leave patient information and private learner records out of your message.",
};
export default function Page() {
  return (
    <WebsitePage
      title="Contact us"
      description="Choose the right contact for your question. Please leave patient information and private learner records out of your message."
    >
      <div className="grid gap-5 md:grid-cols-2">
        <InfoCard title="General enquiries and support">
          <p>
            For help with VocaClin or questions about using the platform, email
            our operations team.
          </p>
          <a
            className="font-semibold text-brand-teal underline"
            href="mailto:care@vocaclin.cv"
          >
            care@vocaclin.cv
          </a>
        </InfoCard>
        <InfoCard title="Institutional enquiries">
          <p>
            Tell us about your organisation and the learning needs of your team.
          </p>
          <WebsiteLink href="/institutions/enquiry">
            Make an institutional enquiry
          </WebsiteLink>
        </InfoCard>
        <InfoCard title="Product feedback">
          <p>Share suggestions about your experience using VocaClin.</p>
          <a
            className="font-semibold text-brand-teal underline"
            href="mailto:feedback@vocaclin.cv"
          >
            feedback@vocaclin.cv
          </a>
        </InfoCard>
        <InfoCard title="Privacy requests">
          <p>
            For a request about your own account or data, use the secure form in
            your learner settings.
          </p>
          <WebsiteLink href="/learn/settings/privacy">
            Open privacy requests
          </WebsiteLink>
        </InfoCard>
      </div>
    </WebsitePage>
  );
}
