import { examViews } from "./ExaminationPreview";
import { privateExamViews } from "./PrivateExaminations";
import { experienceView, identityViews } from "./IdentityJourney";
import { institutionDetailViews } from "./InstitutionDetails";
import { institutionAssessmentViews } from "./InstitutionAssessmentReports";
import { learnerOutcomeViews } from "./LearnerOutcomePreviews";
import { organizationSettingsView } from "./OrganizationSettingsPreview";
import { evaluatorViews, learnerAccessViews } from "./ReleaseAccessPreviews";
import { contributorIntakeView, operationsRecordViews } from "./OperationsRecordPreviews";
import { operationsWorkflowViews } from "./OperationsWorkflowDesigns";
import { operationsServiceViews } from "./OperationsServiceDesigns";
import { credentialDesignViews, discoveryDesignViews } from "./ReleaseDiscoveryDesigns";

// One entry per planned canvas destination; related states reuse that destination.
export const releaseDesignInventory = [
  { area: "Learner examinations · delivered", done: true, screens: [...examViews, ...privateExamViews].map(({ name }) => name) },
  { area: "Identity and experience switching · delivered", done: true, screens: [...identityViews, experienceView].map(({ name }) => name) },
  { area: "Institution membership and assignments · delivered", done: true, screens: institutionDetailViews.map(({ name }) => name) },
  { area: "Institution examinations and reports · delivered", done: true, screens: institutionAssessmentViews.map(({ name }) => name) },
  { area: "Placement options, results and organization settings · delivered", done: true, screens: [...learnerOutcomeViews, organizationSettingsView].map(({ name }) => name) },
  { area: "Evaluation, learning paths, privacy and media · delivered", done: true, screens: [...evaluatorViews, ...learnerAccessViews].map(({ name }) => name) },
  { area: "Platform Operations records and governance · delivered", done: true, screens: operationsRecordViews.filter(({ id }) => id !== contributorIntakeView.id).map(({ name }) => name) },
  { area: "Platform Operations access, oversight and casework · delivered", done: true, screens: operationsWorkflowViews.map(({ name }) => name) },
  { area: "Learner credentials · delivered", done: true, screens: credentialDesignViews.map(({ name }) => name) },
  { area: "Platform Operations service and reporting · delivered", done: true, screens: operationsServiceViews.map(({ name }) => name) },
  { area: "Search and notifications · delivered", done: true, screens: discoveryDesignViews.map(({ name }) => name) },
  { area: "Contributor · staff-only design delivered; workflow gated", done: true, screens: [contributorIntakeView.name] },
] as const;

export const releaseDesignTotal = releaseDesignInventory.reduce((total, group) => total + group.screens.length, 0);
export const releaseDesignDone = releaseDesignInventory.reduce((total, group) => total + (group.done ? group.screens.length : 0), 0);
