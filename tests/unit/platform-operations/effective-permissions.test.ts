import { describe, expect, it } from "vitest";
import type { ScopedPermission } from "@/server/modules/platform-operations/domain/staff-governance/effective-permissions";
import {
  getEffectivePermissions,
  hasEffectivePermission,
} from "@/server/modules/platform-operations/domain/staff-governance/effective-permissions";

describe("effective staff permissions", () => {
  const read: ScopedPermission = {
    code: "audit.read",
    scope: "platform",
    capability: "read",
  };
  const write: ScopedPermission = {
    code: "audit.manage",
    scope: "platform",
    capability: "write",
  };

  it("composes roles, active grants, and overriding restrictions", () => {
    const permissions = getEffectivePermissions({
      roles: ["platform_administrator"],
      rolePermissions: new Map([["platform_administrator", [read, write]]]),
      grants: [
        {
          code: "report.read",
          scope: "org_1",
          capability: "read",
          expiresAt: null,
        },
      ],
      restrictions: [{ ...read, expiresAt: null }],
      at: new Date("2026-11-29T12:00:00.000Z"),
    });

    expect(permissions).toEqual([
      { code: "audit.manage", scope: "platform", capability: "write" },
      { code: "report.read", scope: "org_1", capability: "read" },
    ]);
    expect(
      hasEffectivePermission(permissions, {
        code: "audit.read",
        scope: "platform",
      }),
    ).toBe(false);
  });

  it("keeps Auditor read-only even when write grants exist", () => {
    const permissions = getEffectivePermissions({
      roles: ["auditor"],
      rolePermissions: new Map([["auditor", [read, write]]]),
      grants: [
        {
          code: "case.write",
          scope: "platform",
          capability: "write",
          expiresAt: null,
        },
      ],
      restrictions: [],
      at: new Date("2026-11-29T12:00:00.000Z"),
    });

    expect(permissions).toEqual([read]);
  });

  it("expires grants at the boundary and applies restrictions after role composition", () => {
    const at = new Date("2026-11-29T12:00:00.000Z");
    const permissions = getEffectivePermissions({
      roles: ["support_specialist"],
      rolePermissions: new Map([["support_specialist", [read]]]),
      grants: [{ ...write, expiresAt: at }],
      restrictions: [{ ...read, expiresAt: null }],
      at,
    });

    expect(permissions).toEqual([]);
  });
});
