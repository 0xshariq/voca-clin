import { challenges, journey } from "@/components/public/learning-overview";
import {
  InfoCard,
  WebsiteLink,
  WebsitePage,
} from "@/features/website/website-page";
export const metadata = {
  title: "Products and services | VocaClin",
  description:
    "Explore healthcare English learning for individuals and institutions.",
};
export default function Page() {
  return (
    <WebsitePage
      title="Products and services"
      description="Explore healthcare English learning for individuals and institutions."
    >
      <div className="grid gap-5 md:grid-cols-3">
        {challenges.map(({ id, title, description, icon: Icon }) => (
          <InfoCard key={id} title={title}>
            <Icon aria-hidden="true" className="size-6 text-brand-teal" />
            <p>{description}</p>
          </InfoCard>
        ))}
      </div>
      <InfoCard title="Your learning journey">
        <ol className="grid gap-4 sm:grid-cols-2">
          {journey.map(([label, description]) => (
            <li key={label}>
              <h3 className="font-semibold text-foreground">{label}</h3>
              <p>{description}</p>
            </li>
          ))}
        </ol>
        <WebsiteLink href="/discovery/search">
          Search learning resources
        </WebsiteLink>
      </InfoCard>
      <InfoCard title="Institutional learning">
        <p>
          Manage members and cohorts, assign learning and review permitted
          reports. Ask about availability for your organisation.
        </p>
        <WebsiteLink href="/institutions/enquiry">
          Enquire for your institution
        </WebsiteLink>
      </InfoCard>
    </WebsitePage>
  );
}
