import { articles } from "@/features/website/website-content";
import {
  InfoCard,
  WebsiteLink,
  WebsitePage,
} from "@/features/website/website-page";
export const metadata = {
  title: "Blog and insights | VocaClin",
  description: "Practical ideas for communicating in healthcare settings.",
};
export default function Page() {
  return (
    <WebsitePage
      title="Blog and insights"
      description="Practical ideas for communicating in healthcare settings."
    >
      {articles.map((article) => (
        <InfoCard key={article.slug} title={article.title}>
          <p>{article.summary}</p>
          <WebsiteLink href={"/blog/" + article.slug}>Read article</WebsiteLink>
        </InfoCard>
      ))}
    </WebsitePage>
  );
}
