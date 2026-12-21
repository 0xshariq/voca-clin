import { AssessmentScreen } from "@/features/examinations/components/assessment-screen";
export const instant = false;
export default async function Page({
  params,
}: PageProps<"/learn/assessments/[examinationId]/edit">) {
  const { examinationId } = await params;
  return <AssessmentScreen screen="edit" id={examinationId} />;
}
