import { expect } from "chai";
import sinon from "sinon";
import AppError from "../src/utils/AppError.js";
import { sanitizeRichText } from "../src/utils/sanitize.js";
import { validate } from "../src/middleware/validate.js";
import {
  createNoteSchema,
  updateNoteSchema,
  listNotesQuerySchema,
  noteIdParamSchema,
} from "../src/validators/noteValidator.js";

const VALID_ID = "8ca78932-558e-42af-b9e8-804be492faba";

describe("createNoteSchema", () => {
  it("trims the title and defaults content to an empty string", () => {
    const result = createNoteSchema.parse({ title: "  Hello  " });

    expect(result).to.deep.equal({ title: "Hello", content: "" });
  });

  it("rejects an empty or whitespace-only title", () => {
    expect(createNoteSchema.safeParse({ title: "" }).success).to.equal(false);
    expect(createNoteSchema.safeParse({ title: "   " }).success).to.equal(
      false,
    );
  });

  it("rejects a title over 200 characters and content over 100000", () => {
    expect(
      createNoteSchema.safeParse({ title: "a".repeat(201) }).success,
    ).to.equal(false);
    expect(
      createNoteSchema.safeParse({ title: "ok", content: "a".repeat(100001) })
        .success,
    ).to.equal(false);
    expect(
      createNoteSchema.safeParse({ title: "a".repeat(200) }).success,
    ).to.equal(true);
  });

  it("rejects unknown fields such as userId", () => {
    expect(
      createNoteSchema.safeParse({ title: "x", userId: 2 }).success,
    ).to.equal(false);
  });

  it("rejects non-string values", () => {
    expect(createNoteSchema.safeParse({ title: 123 }).success).to.equal(false);
    expect(
      createNoteSchema.safeParse({ title: "x", content: ["a"] }).success,
    ).to.equal(false);
  });
});

describe("updateNoteSchema", () => {
  it("accepts a single field", () => {
    expect(updateNoteSchema.safeParse({ title: "New" }).success).to.equal(true);
    expect(
      updateNoteSchema.safeParse({ content: "<p>x</p>" }).success,
    ).to.equal(true);
  });

  it("allows clearing the content with an empty string", () => {
    expect(updateNoteSchema.safeParse({ content: "" }).success).to.equal(true);
  });

  it("rejects an empty object", () => {
    expect(updateNoteSchema.safeParse({}).success).to.equal(false);
  });

  it("rejects an empty title", () => {
    expect(updateNoteSchema.safeParse({ title: "  " }).success).to.equal(false);
  });

  it("rejects attempts to change protected fields", () => {
    expect(updateNoteSchema.safeParse({ userId: 2 }).success).to.equal(false);
    expect(updateNoteSchema.safeParse({ id: VALID_ID }).success).to.equal(
      false,
    );
    expect(
      updateNoteSchema.safeParse({ title: "x", userId: 2 }).success,
    ).to.equal(false);
  });
});

describe("listNotesQuerySchema", () => {
  it("applies defaults", () => {
    expect(listNotesQuerySchema.parse({})).to.deep.equal({
      page: 1,
      limit: 20,
    });
  });

  it("coerces query strings to numbers", () => {
    expect(
      listNotesQuerySchema.parse({ page: "2", limit: "10" }),
    ).to.deep.equal({ page: 2, limit: 10 });
  });

  it("rejects limit above 50 or below 1", () => {
    expect(listNotesQuerySchema.safeParse({ limit: "51" }).success).to.equal(
      false,
    );
    expect(listNotesQuerySchema.safeParse({ limit: "0" }).success).to.equal(
      false,
    );
    expect(listNotesQuerySchema.safeParse({ limit: "50" }).success).to.equal(
      true,
    );
  });

  it("rejects page below 1, non-numeric and decimal values", () => {
    expect(listNotesQuerySchema.safeParse({ page: "0" }).success).to.equal(
      false,
    );
    expect(listNotesQuerySchema.safeParse({ page: "abc" }).success).to.equal(
      false,
    );
    expect(listNotesQuerySchema.safeParse({ page: "1.5" }).success).to.equal(
      false,
    );
  });

  it("rejects unknown query parameters", () => {
    expect(listNotesQuerySchema.safeParse({ sort: "asc" }).success).to.equal(
      false,
    );
  });
});

describe("noteIdParamSchema", () => {
  it("accepts a UUID", () => {
    expect(noteIdParamSchema.safeParse({ id: VALID_ID }).success).to.equal(
      true,
    );
  });

  it("rejects anything that is not a UUID", () => {
    expect(noteIdParamSchema.safeParse({ id: "abc" }).success).to.equal(false);
    expect(noteIdParamSchema.safeParse({ id: "1" }).success).to.equal(false);
    expect(noteIdParamSchema.safeParse({ id: "" }).success).to.equal(false);
  });
});

describe("validate middleware", () => {
  const run = (schema, req, source) => {
    const next = sinon.stub();
    validate(schema, source)(req, {}, next);
    return next;
  };

  it("replaces req.body with the parsed data", () => {
    const req = { body: { title: "  Hi  " } };

    const next = run(createNoteSchema, req);

    expect(req.body).to.deep.equal({ title: "Hi", content: "" });
    expect(next.calledOnceWithExactly()).to.equal(true);
  });

  it("stores query and params in req.validated without touching the originals", () => {
    const req = { query: { page: "2" }, params: { id: VALID_ID } };

    run(listNotesQuerySchema, req, "query");
    run(noteIdParamSchema, req, "params");

    expect(req.validated.query).to.deep.equal({ page: 2, limit: 20 });
    expect(req.validated.params).to.deep.equal({ id: VALID_ID });
    expect(req.query).to.deep.equal({ page: "2" });
  });

  it("forwards a 400 AppError that names the invalid field", () => {
    const next = run(createNoteSchema, { body: { title: "" } });

    const error = next.firstCall.args[0];
    expect(error).to.be.instanceOf(AppError);
    expect(error.statusCode).to.equal(400);
    expect(error.message).to.include("title");
  });
});

describe("sanitizeRichText", () => {
  it("keeps basic formatting", () => {
    const html =
      "<p>Hi <strong>there</strong> <em>you</em></p><ul><li>one</li></ul>";

    expect(sanitizeRichText(html)).to.equal(html);
  });

  it("leaves plain text unchanged", () => {
    expect(sanitizeRichText("just text")).to.equal("just text");
  });

  it("removes script tags together with their content", () => {
    const result = sanitizeRichText("<p>a</p><script>alert(1)</script>");

    expect(result).to.equal("<p>a</p>");
  });

  it("removes inline event handlers and disallowed tags", () => {
    const result = sanitizeRichText(
      '<img src="x" onerror="alert(1)"><p onclick="x()">t</p><iframe src="https://a.com"></iframe>',
    );

    expect(result).to.not.include("onerror");
    expect(result).to.not.include("onclick");
    expect(result).to.not.include("<img");
    expect(result).to.not.include("<iframe");
    expect(result).to.include("<p>t</p>");
  });

  it("removes javascript:, data: and protocol-relative links", () => {
    const result = sanitizeRichText(
      '<a href="javascript:alert(1)">a</a><a href="data:text/html,x">b</a><a href="//evil.com">c</a>',
    );

    expect(result).to.not.include("javascript:");
    expect(result).to.not.include("data:");
    expect(result).to.not.include("evil.com");
  });

  it("keeps http, https and mailto links and forces safe link attributes", () => {
    const result = sanitizeRichText(
      '<a href="https://example.com" target="_self" rel="opener">x</a><a href="mailto:a@b.com">m</a>',
    );

    expect(result).to.include('href="https://example.com"');
    expect(result).to.include("mailto:a@b.com");
    expect(result).to.include('rel="noopener noreferrer"');
    expect(result).to.include('target="_blank"');
    expect(result).to.not.include("_self");
    expect(result).to.not.include('"opener"');
  });
});
