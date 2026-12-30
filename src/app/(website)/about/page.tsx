import {
  InfoCard,
  WebsiteLink,
  WebsitePage,
} from "@/features/website/website-page";

export const metadata = {
  title: "About us | VocaClin",
  description:
    "VocaClin helps people practise the English they use with patients, families and colleagues.",
};
export default function Page() {
  return (
    <WebsitePage
      title="About VocaClin"
      description="VocaClin helps people practise the English they use with patients, families and colleagues."
    >
      <div className="grid gap-5 md:grid-cols-2">
        <InfoCard title="Our purpose">
          <p>
            We want healthcare teams to feel more confident in everyday
            conversations. Learners can practise language for situations they
            encounter at work and reflect on their progress.
          </p>
        </InfoCard>
        <InfoCard title="For institutions">
          <p>
            Institutions can organise learners into cohorts, assign learning and
            run private examinations. Access to each workspace depends on the
            member’s role.
          </p>
        </InfoCard>
      </div>
      <WebsiteLink href="/products">Explore products and services</WebsiteLink>
    </WebsitePage>
  );
}
