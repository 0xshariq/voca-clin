import type { LearningPathRecommendation } from "../../domain/learning-path/learning-path-recommendation";

export function explainLearningRecommendation(
  recommendation: LearningPathRecommendation,
): string {
  switch (recommendation.reason) {
    case "unfinished_current_learning":
      return "This unfinished activity is in a course you linked to this goal.";
    case "required_prerequisite":
      return "This activity is an explicit curriculum prerequisite for other learning linked to this goal.";
    case "required_remaining_learning":
      return "This activity is remaining learning linked to this goal.";
  }
}
