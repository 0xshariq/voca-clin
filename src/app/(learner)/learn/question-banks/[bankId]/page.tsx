import { AssessmentScreen } from "@/features/examinations/components/assessment-screen";
export const instant = false;
export default async function Page({
  params,
}: PageProps<"/learn/question-banks/[bankId]">) {
  const { bankId } = await params;
  return <AssessmentScreen screen="bank" id={bankId} />;
}
