import { ZodError } from "zod";
import { ApiError } from "@/services/api";

export const DOCUMENT_AI_TIMEOUT_MS = 90_000; // Backend AI limit is 60 seconds; allow upload/normalization.
export function documentAiErrorKey(error: unknown, timedOut = false) {
  if (timedOut || (error instanceof ApiError && [408, 504].includes(error.status))) return "invoiceAiTimeout";
  if (error instanceof TypeError) return "invoiceAiConnection";
  if (error instanceof ApiError) {
    if ([401,403].includes(error.status)) return "invoiceAiAccess";
    if (error.status === 429) return "invoiceAiRateLimit";
    if (error.status === 413) return "invoiceAiFileInvalid";
    if ([400,422].includes(error.status)) return "invoiceAiRequestInvalid";
    return "invoiceAiGenerationFailed";
  }
  if (error instanceof Error && error.message === "blocked") return "invoiceAiBlocked";
  return "invoiceAiResponseInvalid";
}

/** Diagnostic metadata only: never log prompts, attachments, raw responses, IDs or provider messages. */
export function reportDocumentAiError(error: unknown, context: {kind: string; operation: "generate" | "preview"; timedOut?: boolean}) {
  const fields = new Set(["draftLines","reply","invoiceNote","description","quantity","unitPrice","taxRate","draftId","unit","unitLabel","conceptItems","conceptTitle","serviceDate","sourceText","needsPrice"]);
  console.error("[document-ai]", {
    ...context,
    category: documentAiErrorKey(error, context.timedOut),
    status: error instanceof ApiError ? error.status : undefined,
    issues: error instanceof ZodError ? error.issues.map(issue=>({code:issue.code,path:issue.path.map(part=>typeof part === "number" || fields.has(String(part)) ? part : "*")})) : undefined,
    reason: error instanceof Error && ["Unknown reference", "Repeated reference", "Invalid number", "Invalid service date", "Description required", "Invalid invoice groups", "Line required"].includes(error.message) ? error.message : undefined,
  });
}
