import { EnquiryScreen } from "@/features/admin/components/enquiry-screen";

export const instant = false;

export default function Enquiries({
  searchParams,
}: PageProps<"/admin/enquiries">) {
  return <EnquiryScreen searchParams={searchParams} />;
}
