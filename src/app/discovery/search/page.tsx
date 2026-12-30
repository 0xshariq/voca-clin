import { publicNavigation } from "@/components/public/navigation";
import { WebsiteFooter } from "@/components/public/website-footer";
import { ExperienceShell } from "@/components/shell/experience-shell";
import { SearchResults } from "@/features/discovery/search-results";

export const metadata = { title: "Explore learning | VocaClin" };

export const instant = false;

export default function DiscoveryPage({
  searchParams,
}: PageProps<"/discovery/search">) {
  return (
    <ExperienceShell
      navigation={publicNavigation}
      footer={<WebsiteFooter />}
      activePath="/discovery/search"
    >
      <main id="main-content">
        <SearchResults path="/discovery/search" searchParams={searchParams} />
      </main>
    </ExperienceShell>
  );
}
