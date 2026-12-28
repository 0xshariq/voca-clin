import type { AiTaskDecision, AiTaskPolicy } from "../modules/ai-assistance";
import { evaluateEntitlement } from "../modules/commercial";
import { isConsentActive } from "../modules/learner-profile-goals";

export async function checkAiTaskPolicy(
  userId: string,
  policy: AiTaskPolicy,
  dependencies: Parameters<typeof isConsentActive>[1] &
    Parameters<typeof evaluateEntitlement>[1],
): Promise<AiTaskDecision> {
  const { purposeId, dataCategoryId, capability } = policy;
  if (
    !(await isConsentActive(
      { userId, purposeId, dataCategoryId },
      dependencies,
    ))
  ) {
    return "consent-required";
  }
  const decision = await evaluateEntitlement(
    { userId, capability, at: new Date() },
    dependencies,
  );
  if (!decision.allowed) return "entitlement-required";
  return "processing-disabled";
}
