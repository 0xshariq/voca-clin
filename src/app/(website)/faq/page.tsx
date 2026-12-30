import { PublicFaq } from "@/components/public/public-faq";
import { WebsiteLink, WebsitePage } from "@/features/website/website-page";
export const metadata = {
  title: "Frequently asked questions | VocaClin",
  description:
    "Find answers about accounts, learning, institutional access and privacy.",
};
export default function Page() {
  return (
    <WebsitePage
      title="Frequently asked questions"
      description="Find answers about accounts, learning, institutional access and privacy."
    >
      <div className="max-w-3xl [&_.faq-trigger]:text-base [&_.faq-answer]:text-base">
        <h2 className="mb-4 font-heading text-xl font-semibold">
          Learning and account access
        </h2>
        <PublicFaq expanded />
      </div>
      <WebsiteLink href="/contact">Contact support</WebsiteLink>
    </WebsitePage>
  );
}
