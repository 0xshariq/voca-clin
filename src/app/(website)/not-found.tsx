import { WebsiteLink, WebsitePage } from "@/features/website/website-page";
export default function NotFound() {
  return (
    <WebsitePage
      title="Page unavailable"
      description="This article or listing is unavailable."
    >
      <WebsiteLink href="/">Return home</WebsiteLink>
    </WebsitePage>
  );
}
