import { LegalDocumentPage } from "@/features/website/legal-document";
import { privacyDocument } from "@/features/website/privacy-document";

import { WebsiteLink } from "@/features/website/website-page";

export const metadata = {
  title: `${privacyDocument.title} (Draft) | VocaClin`,
  description: "Draft pending company approval.",
  robots: { index: false, follow: true },
};

export default function Page() {
  return (
    <LegalDocumentPage document={privacyDocument}>
      <WebsiteLink href="/learn/settings/privacy">
        Manage personal data requests
      </WebsiteLink>
    </LegalDocumentPage>
  );
}
