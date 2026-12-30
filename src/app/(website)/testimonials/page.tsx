import {
  InfoCard,
  WebsiteLink,
  WebsitePage,
} from "@/features/website/website-page";

export const metadata = {
  title: "Testimonials | VocaClin",
  description: "Learner and institution experiences with VocaClin.",
};
export default function Page() {
  return (
    <WebsitePage
      title="Testimonials"
      description="Learner and institution experiences with VocaClin."
    >
      <InfoCard title="Learner stories">
        <p>No testimonials have been published yet.</p>
        <WebsiteLink href="/products">Explore VocaClin</WebsiteLink>
      </InfoCard>
    </WebsitePage>
  );
}
