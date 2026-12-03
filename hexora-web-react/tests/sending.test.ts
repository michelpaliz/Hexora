import { describe, it, expect } from "vitest";
import {
  parseSendingInvoices,
  recipientEmail,
  recipientSchema,
  sendOutcome,
  sent,
  inProgress,
  renderMail,
} from "../src/features/income/sending-contracts";
describe("invoice sending safety", () => {
  it("isolates invoice scope and delivery states", () => {
    expect(() =>
      parseSendingInvoices(
        [{ id: "i1", groupId: "other", status: "issued" }],
        "g1",
      ),
    ).toThrow();
    const rows = parseSendingInvoices(
      [
        { id: "i1", groupId: "g1", status: "issued", deliveryStatus: "queued" },
        { id: "i2", groupId: "g1", status: "issued", deliveryStatus: "sent" },
      ],
      "g1",
    );
    expect(inProgress(rows[0])).toBe(true);
    expect(sent(rows[0])).toBe(false);
    expect(sent(rows[1])).toBe(true);
  });
  it("does not mistake reused or pending responses for new sends", () => {
    expect(sendOutcome({ ok: true })).toBe("sent");
    expect(sendOutcome({ ok: true, inProgress: true })).toBe("uncertain");
    expect(sendOutcome({ ok: true, reused: true })).toBe("uncertain");
    expect(sendOutcome({})).toBe("uncertain");
  });
  it("uses the billing recipient and renders supported template variables", () => {
    const client = recipientSchema.parse({
      id: "c1",
      groupId: "g1",
      name: "Client",
      billing: { email: "billing@example.com" },
      contact: { email: "other@example.com" },
    });
    expect(recipientEmail(client)).toBe("billing@example.com");
    expect(recipientEmail(recipientSchema.parse({ id: "c2", groupId: "g1", name: "Customer", email: "customer@example.com" }))).toBe("customer@example.com");
    expect(
      renderMail("Hello {{ clientName }} {{unknown}}", {
        clientName: "Client",
      }),
    ).toBe("Hello Client {{unknown}}");
  });
});
