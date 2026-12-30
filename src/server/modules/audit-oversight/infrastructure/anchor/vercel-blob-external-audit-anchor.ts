import "server-only";

import {
  get as getBlob,
  list as listBlobs,
  put as putBlob,
} from "@vercel/blob";
import type {
  AuditAnchor,
  ExternalAuditAnchor,
} from "../../ports/external-audit-anchor";

const anchorPrefix = "audit-anchors/";

/**
 * Private Vercel Blob storage behind the ExternalAuditAnchor port. Each anchor
 * is written to its own path derived from the checkpoint identifier with
 * overwrite disabled, so an existing anchor can never be replaced. Objects
 * contain only anchor metadata and the checkpoint signature — never signing
 * secrets or learner data.
 */
export class VercelBlobExternalAuditAnchor implements ExternalAuditAnchor {
  constructor(private readonly token: string) {
    if (!token.trim()) {
      throw new Error("Vercel Blob access is not configured.");
    }
  }

  private pathFor(checkpointId: string): string {
    return `${anchorPrefix}${encodeURIComponent(checkpointId)}.json`;
  }

  async write(anchor: AuditAnchor): Promise<void> {
    const body = JSON.stringify({
      idempotencyKey: anchor.idempotencyKey,
      checkpointId: anchor.checkpointId,
      throughSequence: anchor.throughSequence,
      chainHash: anchor.chainHash,
      keyId: anchor.keyId,
      signature: anchor.signature,
      previousCheckpointId: anchor.previousCheckpointId,
      anchoredAt: anchor.anchoredAt.toISOString(),
    });
    await putBlob(this.pathFor(anchor.checkpointId), body, {
      access: "private",
      addRandomSuffix: false,
      allowOverwrite: false,
      contentType: "application/json",
      token: this.token,
    });
  }

  async readLatest(): Promise<AuditAnchor | null> {
    let cursor: string | undefined;
    let latest: AuditAnchor | null = null;
    do {
      const result = await listBlobs({
        prefix: anchorPrefix,
        token: this.token,
        cursor,
      });
      for (const blob of result.blobs) {
        const anchor = await this.readByPath(blob.pathname);
        if (!anchor) throw new Error("Unreadable audit anchor.");
        if (
          latest &&
          anchor.throughSequence === latest.throughSequence &&
          anchor.checkpointId !== latest.checkpointId
        )
          throw new Error("Conflicting audit anchors.");
        if (!latest || anchor.throughSequence > latest.throughSequence)
          latest = anchor;
      }
      if (result.hasMore && !result.cursor)
        throw new Error("Incomplete audit anchor listing.");
      cursor = result.hasMore ? result.cursor : undefined;
    } while (cursor);
    return latest;
  }

  async readByCheckpointId(checkpointId: string): Promise<AuditAnchor | null> {
    return this.readByPath(this.pathFor(checkpointId));
  }

  private async readByPath(pathname: string): Promise<AuditAnchor | null> {
    try {
      const result = await getBlob(pathname, {
        access: "private",
        token: this.token,
      });
      if (!result || !result.stream) return null;
      const text = await new Response(result.stream).text();
      return parseAnchor(text);
    } catch {
      return null;
    }
  }
}

function parseAnchor(text: string): AuditAnchor | null {
  try {
    const parsed = JSON.parse(text) as Record<string, unknown>;
    if (
      typeof parsed.checkpointId !== "string" ||
      typeof parsed.idempotencyKey !== "string" ||
      typeof parsed.chainHash !== "string" ||
      typeof parsed.keyId !== "string" ||
      typeof parsed.signature !== "string" ||
      typeof parsed.throughSequence !== "number" ||
      typeof parsed.anchoredAt !== "string"
    ) {
      return null;
    }
    const anchoredAt = new Date(parsed.anchoredAt);
    if (Number.isNaN(anchoredAt.getTime())) return null;
    return Object.freeze({
      idempotencyKey: parsed.idempotencyKey,
      checkpointId: parsed.checkpointId,
      throughSequence: parsed.throughSequence,
      chainHash: parsed.chainHash,
      keyId: parsed.keyId,
      signature: parsed.signature,
      previousCheckpointId:
        typeof parsed.previousCheckpointId === "string"
          ? parsed.previousCheckpointId
          : null,
      anchoredAt,
    });
  } catch {
    return null;
  }
}
