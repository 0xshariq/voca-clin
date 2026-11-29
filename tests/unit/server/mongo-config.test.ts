import { describe, expect, it } from "vitest";
import { parseMongoConfiguration } from "@/server/infrastructure/config/env-schema";

describe("parseMongoConfiguration", () => {
  it("accepts Atlas and local URIs and defaults to the VocaClin database", () => {
    expect(
      parseMongoConfiguration({
        MONGODB_URI: "mongodb+srv://cluster.example.net/?retryWrites=true",
      }),
    ).toEqual({
      uri: "mongodb+srv://cluster.example.net/?retryWrites=true",
      databaseName: "voca_clin",
    });

    expect(
      parseMongoConfiguration({
        MONGODB_URI: "mongodb://127.0.0.1:27017",
        MONGODB_DATABASE: "voca_clin_local",
      }),
    ).toEqual({
      uri: "mongodb://127.0.0.1:27017",
      databaseName: "voca_clin_local",
    });
  });

  it("reports invalid setting names without echoing URI values", () => {
    let message = "";

    try {
      parseMongoConfiguration({ MONGODB_URI: "private-connection-value" });
    } catch (error) {
      message = error instanceof Error ? error.message : "";
    }

    expect(message).toBe("Invalid MongoDB configuration: MONGODB_URI.");
    expect(message).not.toContain("private-connection-value");
  });

  it("rejects unsupported database names without disclosing supplied values", () => {
    expect(() =>
      parseMongoConfiguration({
        MONGODB_URI: "mongodb://127.0.0.1:27017",
        MONGODB_DATABASE: "invalid/database-name",
      }),
    ).toThrow("Invalid MongoDB configuration: MONGODB_DATABASE.");
  });
});
