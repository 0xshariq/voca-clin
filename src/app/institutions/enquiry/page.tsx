import type { Metadata } from "next";
import { InstitutionEnquiryPage } from "@/components/public/institution-enquiry-page";

export const metadata: Metadata = {
  title: "For institutions | VocaClin",
  description:
    "Explore VocaClin's approach to healthcare English learning for institutions.",
};

export const instant = false;

export default async function EnquiryPage({
  searchParams,
}: PageProps<"/institutions/enquiry">) {
  const { status } = await searchParams;
  return (
    <InstitutionEnquiryPage
      status={typeof status === "string" ? status : undefined}
    />
  );
}
