import {
  InfoCard,
  WebsiteLink,
  WebsitePage,
} from "@/features/website/website-page";

export const metadata = {
  title: "Clients and partners | VocaClin",
  description: "Explore institutional collaborations with VocaClin.",
};
export default function Page() {
  return (
    <WebsitePage
      title="Clients and partners"
      description="Explore institutional collaborations with VocaClin."
    >
      <InfoCard title="Partnerships">
        <p>There are no public partnership announcements yet.</p>
        <WebsiteLink href="/institutions/enquiry">
          Talk to us about your organisation
        </WebsiteLink>
      </InfoCard>
    </WebsitePage>
  );
}
