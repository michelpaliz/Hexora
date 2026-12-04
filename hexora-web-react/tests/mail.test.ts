import { describe, expect, it } from "vitest";
import { parseMailPage, parseMessage } from "../src/features/emails/contracts";

describe("mail wire contract", () => {
  it("accepts actual list/search and body-only detail responses", () => {
    const item = {
      id: "m1",
      from_address: "a@example.com",
      subject: "Hello",
      unread: true,
    };
    expect(
      parseMailPage({ items: [item], nextCursor: "opaque" }, "g1").nextCursor,
    ).toBe("opaque");
    expect(parseMailPage({ results: [item] }, "g1").items[0].from).toBe(
      "a@example.com",
    );
    expect(parseMessage({ id: "m1", text_body: "Message" }, "g1").text).toBe(
      "Message",
    );
  });
  it("rejects malformed envelopes, missing identity and explicit cross-business data", () => {
    expect(() => parseMailPage({ success: true }, "g1")).toThrow();
    expect(() => parseMessage({ subject: "Missing id" }, "g1")).toThrow();
    expect(() => parseMessage({ id: "m1", groupId: "g2" }, "g1")).toThrow();
  });
  it("keeps HTML-only messages separate from plain text", () => {
    const message = parseMessage(
      { id: "m1", html_body: "<script>alert(1)</script>" },
      "g1",
    );
    expect(message.text).toBe("");
    expect(message.htmlOnly).toBe(true);
  });
});

import {
  parseThread,
  parseAccount,
  threadsSchema,
  recipients,
  mailHtmlDocument,
  storageUploadUrl,
} from "../src/features/emails/contracts";
it("validates thread identity, message business and pagination contracts", () => {
  expect(() =>
    parseThread({ threadKey: "other", messages: [] }, "g1", "t1"),
  ).toThrow();
  expect(() =>
    parseThread(
      { threadKey: "t1", messages: [{ id: "m", groupId: "g2" }] },
      "g1",
      "t1",
    ),
  ).toThrow();
  const messages = parseThread(
    {
      threadKey: "t1",
      messages: [
        {
          id: "m",
          to_address: "a@example.com",
          reply_to: "r@example.com",
          attachments: [{ id: "a", filename: "invoice.pdf", size: 20 }],
        },
      ],
    },
    "g1",
    "t1",
  );
  expect(messages[0].to).toBe("a@example.com");
  expect(messages[0].replyTo).toBe("r@example.com");
  expect(messages[0].attachments[0].id).toBe("a");
  expect(() =>
    threadsSchema.parse({ results: [{ threadKey: "t1" }], nextCursor: null }),
  ).toThrow();
});
it("validates mailbox scope and strips secrets from account reads", () => {
  expect(() =>
    parseAccount({ configured: false, groupId: "g2" }, "g1"),
  ).toThrow();
  expect(
    parseAccount(
      { configured: true, groupId: "g1", imapPassword: "secret" },
      "g1",
    ),
  ).not.toHaveProperty("imapPassword");
});
it("validates and deduplicates all recipient lists", () => {
  expect(
    recipients("a@example.com; b@example.com\na@example.com", true),
  ).toEqual(["a@example.com", "b@example.com"]);
  expect(() => recipients("", true)).toThrow();
  expect(() => recipients("a@example.com;not email")).toThrow();
  expect(recipients("")).toEqual([]);
});
it("isolates HTML and only accepts HTTPS Azure upload URLs", () => {
  expect(mailHtmlDocument('<img src="https://tracker.invalid">')).toContain(
    "default-src 'none'",
  );
  expect(mailHtmlDocument("test")).toContain("form-action 'none'");
  expect(() =>
    storageUploadUrl("https://blob.core.windows.net.evil.example/a"),
  ).toThrow();
  expect(() => storageUploadUrl("http://x.blob.core.windows.net/a")).toThrow();
  expect(storageUploadUrl("https://x.blob.core.windows.net/a?sig=x")).toContain(
    "https://x.blob.core.windows.net",
  );
});

import {
  senderName,
  senderInitials,
  readableMailText,
} from "../src/features/emails/mail-presentation";
it("presents sender names without quoting or address noise", () => {
  expect(senderName('"VerifiCAE" <support@example.com>')).toBe("VerifiCAE");
  expect(senderInitials('"Carlos Bisquert" <c@example.com>')).toBe("CB");
  expect(senderName("Support · support@example.com")).toBe("Support");
  expect(senderName("support@example.com")).toBe("support@example.com");
});
it("replaces inline image data without dropping adjacent message text or links", () => {
  expect(
    readableMailText(
      "Logo [data:image/png;base64,aGVsbG8=]\nInvoice due tomorrow https://example.com",
      "Embedded image",
    ),
  ).toBe("Logo [Embedded image]\nInvoice due tomorrow https://example.com");
  expect(
    readableMailText(
      "Hola data:image/jpeg;base64,YQ== fin",
      "Imagen incrustada",
    ),
  ).toBe("Hola [Imagen incrustada] fin");
});
it("compacts blank email spacing while retaining paragraphs and line content", () => {
  expect(
    readableMailText(
      "\r\nHello\r\n\r\n  \r\n\r\nInvoice 001\r\nAmount: 10\r\n",
      "Image",
    ),
  ).toBe("Hello\n\nInvoice 001\nAmount: 10");
});

it("outgoing previews can show HTTPS images without enabling scripts or forms", () => {
  const html = mailHtmlDocument(
    '<img src="https://assets.example.com/logo.png">',
    true,
  );
  expect(html).toContain("img-src data: https:");
  expect(html).toContain("default-src 'none'");
  expect(html).toContain("form-action 'none'");
  expect(html).toContain("base-uri 'none'");
  expect(mailHtmlDocument("incoming")).toContain("img-src data:;");
});
