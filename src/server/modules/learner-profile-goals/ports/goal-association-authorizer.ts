export type GoalLinkedLearningRecord = Readonly<{
  type: "enrolment" | "progress_evidence";
  id: string;
}>;

export interface GoalAssociationAuthorizer {
  canAssociate(input: {
    learnerUserId: string;
    record: GoalLinkedLearningRecord;
  }): Promise<boolean>;
}
