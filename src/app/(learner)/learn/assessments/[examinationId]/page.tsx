import { AssessmentScreen } from "@/features/examinations/components/assessment-screen";
export const instant = false;
export default async function Page({
  params,
}: PageProps<"/learn/assessments/[examinationId]">) {
  const { examinationId } = await params;
  return <AssessmentScreen screen="details" id={examinationId} />;
}
