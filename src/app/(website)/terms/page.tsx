import { LegalDocumentPage } from "@/features/website/legal-document";
import { termsDocument } from "@/features/website/terms-document";

import { WebsiteLink } from "@/features/website/website-page";

export const metadata = {
  title: `${termsDocument.title} (Draft) | VocaClin`,
  description: "Draft pending company approval.",
  robots: { index: false, follow: true },
};

export default function Page() {
  return (
    <LegalDocumentPage document={termsDocument}>
      <WebsiteLink href="/contact">Ask about access</WebsiteLink>
    </LegalDocumentPage>
  );
}
