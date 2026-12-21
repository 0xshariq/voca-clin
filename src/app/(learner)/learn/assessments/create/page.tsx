import { AssessmentScreen } from "@/features/examinations/components/assessment-screen";
export const instant = false;
export default async function Page() {
  return <AssessmentScreen screen="create" />;
}
