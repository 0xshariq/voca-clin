import { notFound } from "next/navigation";
import { articles } from "@/features/website/website-content";
import {
  InfoCard,
  WebsiteLink,
  WebsitePage,
} from "@/features/website/website-page";
export function generateStaticParams() {
  return articles.map(({ slug }) => ({ slug }));
}
type Props = PageProps<"/blog/[slug]">;
async function findEntry({ params }: Props) {
  const { slug } = await params;
  const entry = articles.find((item) => item.slug === slug);
  if (!entry) notFound();
  return entry;
}
export async function generateMetadata(props: Props) {
  const entry = await findEntry(props);
  return { title: entry.title + " | VocaClin", description: entry.summary };
}
export default async function Page(props: Props) {
  const entry = await findEntry(props);
  return (
    <WebsitePage title={entry.title} description={entry.summary}>
      {entry.sections.map(([title, text]) => (
        <InfoCard key={title} title={title}>
          <p>{text}</p>
        </InfoCard>
      ))}
      <WebsiteLink href="/blog">All articles</WebsiteLink>
    </WebsitePage>
  );
}
