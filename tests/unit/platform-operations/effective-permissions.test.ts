import { describe, expect, it } from "vitest";
import type { ScopedPermission } from "@/server/modules/platform-operations/domain/staff-governance/effective-permissions";
import {
  getEffectivePermissions,
  hasEffectivePermission,
} from "@/server/modules/platform-operations/domain/staff-governance/effective-permissions";
import { createStaffMember } from "@/server/modules/platform-operations/domain/staff-governance/staff-member";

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
        capability: "read",
      }),
    ).toBe(false);
  });

  it("does not let a read grant authorize a mutating capability", () => {
    expect(
      hasEffectivePermission([read], {
        code: read.code,
        scope: read.scope,
        capability: "write",
      }),
    ).toBe(false);
    expect(
      hasEffectivePermission([read], {
        code: read.code,
        scope: read.scope,
        capability: "read",
      }),
    ).toBe(true);
  });

  it("rejects unknown roles before a staff member can be evaluated", () => {
    expect(() =>
      createStaffMember({
        id: "staff_1",
        userId: "user_1",
        status: "active",
        roles: ["unapproved_role"] as never,
        createdAt: new Date("2026-11-29T10:00:00.000Z"),
        updatedAt: new Date("2026-11-29T10:00:00.000Z"),
      }),
    ).toThrow("A staff member cannot have an unknown role.");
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
