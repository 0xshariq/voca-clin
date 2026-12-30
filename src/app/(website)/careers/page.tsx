import { openings } from "@/features/website/website-content";
import {
  InfoCard,
  WebsiteLink,
  WebsitePage,
} from "@/features/website/website-page";
export const metadata = {
  title: "Careers | VocaClin",
  description: "Explore job and internship opportunities at VocaClin.",
};
export default function Page() {
  return (
    <WebsitePage
      title="Careers"
      description="Explore job and internship opportunities at VocaClin."
    >
      {openings.length ? (
        openings.map((job) => (
          <InfoCard key={job.slug} title={job.title}>
            <p>{job.location}</p>
            <WebsiteLink href={"/careers/" + job.slug}>
              View position
            </WebsiteLink>
          </InfoCard>
        ))
      ) : (
        <InfoCard title="Current openings">
          <p>There are no published vacancies at the moment.</p>
          <WebsiteLink href="/about">About VocaClin</WebsiteLink>
        </InfoCard>
      )}
    </WebsitePage>
  );
}
