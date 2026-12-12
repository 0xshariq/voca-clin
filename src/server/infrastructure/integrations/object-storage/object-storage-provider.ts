export type TemporaryObjectUrl = Readonly<{
  url: string;
  expiresAt: Date;
}>;

export interface ObjectStorageProvider {
  createUploadUrl(
    input: Readonly<{
      objectKey: string;
      expiresAt: Date;
    }>,
  ): Promise<TemporaryObjectUrl>;
  createDownloadUrl(
    input: Readonly<{
      objectKey: string;
      expiresAt: Date;
    }>,
  ): Promise<TemporaryObjectUrl>;
  moveObject(
    input: Readonly<{
      sourceKey: string;
      destinationKey: string;
    }>,
  ): Promise<void>;
  deleteObject(input: Readonly<{ objectKey: string }>): Promise<void>;
}
