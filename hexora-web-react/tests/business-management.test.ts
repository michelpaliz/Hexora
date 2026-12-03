import { describe, it, expect } from "vitest";
import {
  parsePrivateDocuments,
  parsePrivateDocument,
  parseInvitations,
  canManageMember,
  assignableRoles,
} from "../src/features/dashboard/business-management-contracts";
describe("business management contracts", () => {
  const doc = { _id: "d1", groupId: "g1", fileName: "contract.pdf" };
  it("accepts existing document list envelopes and retains identifiers", () => {
    for (const payload of [[doc], { items: [doc] }, { documents: [doc] }])
      expect(parsePrivateDocuments(payload, "g1")[0]._id).toBe("d1");
  });
  it("rejects documents and invitations from another business", () => {
    expect(() => parsePrivateDocuments([doc], "g2")).toThrow();
    expect(() =>
      parseInvitations(
        [{ _id: "i1", groupId: "g2", role: "member", status: "Pending" }],
        "g1",
      ),
    ).toThrow();
  });
  it("verifies save response document identity", () => {
    expect(() => parsePrivateDocument({ document: doc }, "g1", "d2")).toThrow();
    expect(parsePrivateDocument({ document: doc }, "g1", "d1").fileName).toBe(
      "contract.pdf",
    );
  });
  it("never permits self/owner/peer/unknown role escalation", () => {
    expect(canManageMember("owner", "member", "u1", "u1")).toBe(false);
    expect(canManageMember("owner", "member", "u1", "u2", "u2")).toBe(false);
    expect(canManageMember("admin", "admin", "u1", "u2")).toBe(false);
    expect(canManageMember("owner", "custom", "u1", "u2")).toBe(false);
    expect(canManageMember("admin", "member", "u1", "u2")).toBe(true);
    expect(assignableRoles("co-admin")).toEqual(["member"]);
    expect(assignableRoles("custom")).toEqual([]);
  });
});
