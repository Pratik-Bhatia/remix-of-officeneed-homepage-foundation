import sanitizeHtml from "sanitize-html";

/** Strips scripts, event handlers and unsafe URLs from catalog HTML before rendering. */
export function safeHtml(html: string | null | undefined): string {
  return sanitizeHtml(html ?? "", {
    allowedTags: sanitizeHtml.defaults.allowedTags.concat(["img", "span", "h1", "h2", "u", "s"]),
    allowedAttributes: { a: ["href", "title", "target", "rel"], img: ["src", "alt", "width", "height"], "*": ["class"] },
    allowedSchemes: ["http", "https", "mailto", "tel"],
  });
}
