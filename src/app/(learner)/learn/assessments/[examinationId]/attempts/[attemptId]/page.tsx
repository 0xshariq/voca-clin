import { AssessmentScreen } from "@/features/examinations/components/assessment-screen";
export const instant = false;
export default async function Page({
  params,
}: PageProps<"/learn/assessments/[examinationId]/attempts/[attemptId]">) {
  const { examinationId, attemptId } = await params;
  return (
    <AssessmentScreen screen="attempt" id={examinationId} attempt={attemptId} />
  );
}
