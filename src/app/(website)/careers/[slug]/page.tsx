import { notFound } from "next/navigation";
import { Suspense } from "react";
import { openings } from "@/features/website/website-content";
import {
  InfoCard,
  WebsiteLink,
  WebsitePage,
} from "@/features/website/website-page";

type Props = PageProps<"/careers/[slug]">;
async function findEntry({ params }: Props) {
  const { slug } = await params;
  const entry = openings.find((item) => item.slug === slug);
  if (!entry) notFound();
  return entry;
}
export async function generateMetadata(props: Props) {
  const entry = await findEntry(props);
  return { title: entry.title + " | VocaClin", description: entry.description };
}
export default function Page(props: Props) {
  return (
    <Suspense fallback={<output>Loading career details…</output>}>
      <OpeningDetails {...props} />
    </Suspense>
  );
}
async function OpeningDetails(props: Props) {
  const entry = await findEntry(props);
  return (
    <WebsitePage title={entry.title} description={entry.description}>
      <InfoCard title="Application details">
        <p>Application deadline {entry.deadline}</p>
        <a className="text-brand-teal underline" href="mailto:hr@vocaclin.cv">
          Contact recruitment
        </a>
      </InfoCard>
      <WebsiteLink href="/careers">All openings</WebsiteLink>
    </WebsitePage>
  );
}
