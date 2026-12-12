import { ApplicationError } from "@/server/application/errors/application-error";
import { applicationErrorCodes } from "@/server/application/errors/error-code";
import type { CurriculumAccessPolicy } from "../../ports/curriculum-access-policy";
import type { CurriculumRepository } from "../../ports/curriculum-repository";

export async function getCurriculum(
  input: Readonly<{ id: string; version?: number }>,
  dependencies: Readonly<{
    accessPolicy: CurriculumAccessPolicy;
    repository: CurriculumRepository;
  }>,
) {
  await dependencies.accessPolicy.authorize({
    action: "curriculum.read",
    curriculumId: input.id,
  });
  const curriculum = await dependencies.repository.findById(input);
  if (!curriculum) {
    throw new ApplicationError(
      applicationErrorCodes.notFound,
      "The curriculum was not found.",
    );
  }
  return curriculum;
}
