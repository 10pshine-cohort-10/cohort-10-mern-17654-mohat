import sanitizeHtml from "sanitize-html";

const OPTIONS = {
  allowedTags: [
    "p",
    "br",
    "hr",
    "strong",
    "b",
    "em",
    "i",
    "u",
    "s",
    "h1",
    "h2",
    "h3",
    "blockquote",
    "pre",
    "code",
    "ul",
    "ol",
    "li",
    "a",
  ],
  allowedAttributes: { a: ["href", "title", "rel", "target"] },
  allowedSchemes: ["http", "https", "mailto"],
  allowProtocolRelative: false,
  // Forces safe link behavior regardless of what the client sent
  transformTags: {
    a: sanitizeHtml.simpleTransform("a", {
      rel: "noopener noreferrer",
      target: "_blank",
    }),
  },
};

/**
 * @param {string} html
 * @returns {string}
 */
export const sanitizeRichText = (html) => sanitizeHtml(html, OPTIONS);
