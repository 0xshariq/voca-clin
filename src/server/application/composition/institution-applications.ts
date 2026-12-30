import "server-only";
import type { ClientSession } from "mongodb";
import { getDatabase } from "@/server/infrastructure/persistence/mongodb";
import { pendingNotice } from "@/server/infrastructure/persistence/mongodb/notice-delivery";

export type InstitutionApplication = {
  _id: string;
  applicant: string;
  values: Record<string, string>;
  status:
    | "draft"
    | "submitted"
    | "under review"
    | "additional information required"
    | "approved"
    | "rejected"
    | "withdrawn";
  revision: number;
  updatedAt: Date;
  note?: string;
  reviewer?: string;
  requestId?: string;
  organizationId?: string;
};

export async function institutionApplications() {
  return (await getDatabase()).collection<InstitutionApplication>(
    "vc_institution_applications",
  );
}

export async function changeApplication(
  current: InstitutionApplication,
  changes: Partial<InstitutionApplication>,
  session: ClientSession,
) {
  const result = await (await institutionApplications()).updateOne(
    { _id: current._id, revision: current.revision },
    {
      $set: {
        ...changes,
        updatedAt: new Date(),
        ...(changes.status &&
        ["approved", "rejected", "additional information required"].includes(
          changes.status,
        )
          ? { notice: pendingNotice(current.revision + 1) }
          : {}),
      },
      $inc: { revision: 1 },
    },
    { session },
  );
  if (!result.matchedCount) throw new Error("Application changed.");
}
