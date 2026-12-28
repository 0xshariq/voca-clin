import type { MeaningfulActivityKind } from "../domain/session-policy";

export type MeaningfulActivityRecord = Readonly<{
  userId: string;
  sessionId: string;
  lastMeaningfulAt: Date;
}>;

export interface MeaningfulActivityRepository {
  record(
    input: Readonly<{
      userId: string;
      sessionId: string;
      kind: MeaningfulActivityKind;
      at: Date;
    }>,
  ): Promise<MeaningfulActivityRecord>;
  find(
    input: Readonly<{ userId: string; sessionId: string }>,
  ): Promise<MeaningfulActivityRecord | null>;
}
