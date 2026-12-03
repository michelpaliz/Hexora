/** Presentation only: original addresses and message bodies remain intact. */
export function senderName(address: string): string {
  const value = address.trim();
  const named = value.match(/^"?([^"<>]+?)"?\s*</)?.[1];
  return (named || value.split(" · ")[0]).replace(/^"|"$/g, "").trim();
}

export function senderInitials(address: string): string {
  return (
    senderName(address)
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((word) => Array.from(word)[0].toLocaleUpperCase())
      .join("") || "@"
  );
}

export function readableMailText(body: string, imageLabel: string): string {
  // Some providers flatten inline images to bracketed data URLs in text/plain.
  // Replace only those encoded payloads, never ordinary prose or remote links.
  return body
    .replace(
      /\[?data:image\/[a-z0-9.+-]+;base64,[a-z0-9+/=]+\]?/gi,
      `[${imageLabel}]`,
    )
    .replace(/\r\n/g, "\n")
    .replace(/\n[\t ]*\n(?:[\t ]*\n)+/g, "\n\n")
    .trim();
}
