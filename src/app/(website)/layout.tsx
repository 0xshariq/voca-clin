import { publicNavigation } from "@/components/public/navigation";
import { WebsiteFooter } from "@/components/public/website-footer";
import { ExperienceShell } from "@/components/shell/experience-shell";

export default function WebsiteLayout({ children }: LayoutProps<"/">) {
  return (
    <ExperienceShell navigation={publicNavigation} footer={<WebsiteFooter />}>
      <main id="main-content" className="site-container py-10 sm:py-16">
        {children}
      </main>
    </ExperienceShell>
  );
}
