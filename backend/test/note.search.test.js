import { expect } from "chai";
import sinon from "sinon";
import { Op } from "sequelize";
import Note from "../src/models/Note.js";
import * as noteService from "../src/services/noteService.js";
import {
  createNoteSchema,
  updateNoteSchema,
  listNotesQuerySchema,
} from "../src/validators/noteValidator.js";

const USER_ID = 1;
const BASE = { page: 1, limit: 20 };

const stubList = () =>
  sinon.stub(Note, "findAndCountAll").resolves({ rows: [], count: 0 });

describe("listNotes filters", () => {
  afterEach(() => sinon.restore());

  it("only filters by owner when no filters are given", async () => {
    const stub = stubList();

    await noteService.listNotes(USER_ID, BASE);

    expect(stub.firstCall.args[0].where).to.deep.equal({ userId: USER_ID });
  });

  it("searches the title and the visible text of the content, case-insensitively", async () => {
    const stub = stubList();

    await noteService.listNotes(USER_ID, { ...BASE, search: "milk" });

    const { where } = stub.firstCall.args[0];
    expect(where.userId).to.equal(USER_ID);
    expect(where[Op.or]).to.have.lengthOf(2);
    expect(where[Op.or][0].title[Op.iLike]).to.equal("%milk%");

    const contentCondition = where[Op.or][1];
    expect(contentCondition.comparator).to.equal("ILIKE");
    expect(contentCondition.logic).to.equal("%milk%");
    expect(contentCondition.attribute.fn).to.equal("replace");
  });
  it("escapes LIKE wildcards so they are matched literally", async () => {
    const stub = stubList();

    await noteService.listNotes(USER_ID, { ...BASE, search: "50%_off" });

    const { where } = stub.firstCall.args[0];
    expect(where[Op.or][0].title[Op.iLike]).to.equal("%50\\%\\_off%");
  });

  it("turns a date range into whole UTC days", async () => {
    const stub = stubList();

    await noteService.listNotes(USER_ID, {
      ...BASE,
      from: "2026-12-01",
      to: "2026-12-03",
    });

    const { updatedAt } = stub.firstCall.args[0].where;
    expect(updatedAt[Op.gte].toISOString()).to.equal(
      "2026-12-01T00:00:00.000Z",
    );
    expect(updatedAt[Op.lte].toISOString()).to.equal(
      "2026-12-03T23:59:59.999Z",
    );
  });

  it("supports an open-ended range", async () => {
    const stub = stubList();

    await noteService.listNotes(USER_ID, { ...BASE, from: "2026-12-01" });

    const { updatedAt } = stub.firstCall.args[0].where;
    expect(updatedAt[Op.gte]).to.be.instanceOf(Date);
    expect(updatedAt[Op.lte]).to.equal(undefined);
  });

  it("keeps the owner filter when combining search and dates", async () => {
    const stub = stubList();

    await noteService.listNotes(USER_ID, {
      ...BASE,
      search: "x",
      from: "2026-12-01",
    });

    const { where } = stub.firstCall.args[0];
    expect(where.userId).to.equal(USER_ID);
    expect(where[Op.or]).to.have.lengthOf(2);
    expect(where.updatedAt[Op.gte]).to.be.instanceOf(Date);
  });
});

describe("listNotesQuerySchema search and dates", () => {
  it("trims the search text", () => {
    expect(listNotesQuerySchema.parse({ search: "  milk  " }).search).to.equal(
      "milk",
    );
  });

  it("rejects empty and over-long search text", () => {
    expect(listNotesQuerySchema.safeParse({ search: "   " }).success).to.equal(
      false,
    );
    expect(
      listNotesQuerySchema.safeParse({ search: "a".repeat(101) }).success,
    ).to.equal(false);
    expect(
      listNotesQuerySchema.safeParse({ search: "a".repeat(100) }).success,
    ).to.equal(true);
  });

  it("accepts YYYY-MM-DD dates and rejects other formats", () => {
    expect(
      listNotesQuerySchema.safeParse({ from: "2026-12-01" }).success,
    ).to.equal(true);
    expect(
      listNotesQuerySchema.safeParse({ from: "2026/12/01" }).success,
    ).to.equal(false);
    expect(
      listNotesQuerySchema.safeParse({ from: "2026-13-45" }).success,
    ).to.equal(false);
    expect(
      listNotesQuerySchema.safeParse({ to: "yesterday" }).success,
    ).to.equal(false);
  });

  it("rejects a range where from is after to", () => {
    expect(
      listNotesQuerySchema.safeParse({ from: "2026-12-31", to: "2026-12-01" })
        .success,
    ).to.equal(false);
    expect(
      listNotesQuerySchema.safeParse({ from: "2026-12-01", to: "2026-12-01" })
        .success,
    ).to.equal(true);
  });
});

describe("null characters", () => {
  const withNul = "a\u0000b";

  it("are rejected in title, content and search", () => {
    expect(createNoteSchema.safeParse({ title: withNul }).success).to.equal(
      false,
    );
    expect(
      createNoteSchema.safeParse({ title: "ok", content: withNul }).success,
    ).to.equal(false);
    expect(updateNoteSchema.safeParse({ title: withNul }).success).to.equal(
      false,
    );
    expect(updateNoteSchema.safeParse({ content: withNul }).success).to.equal(
      false,
    );
    expect(
      listNotesQuerySchema.safeParse({ search: withNul }).success,
    ).to.equal(false);
  });

  it("do not affect normal text", () => {
    expect(
      createNoteSchema.safeParse({ title: "ok", content: "<p>fine</p>" })
        .success,
    ).to.equal(true);
    expect(updateNoteSchema.safeParse({ content: "fine" }).success).to.equal(
      true,
    );
    expect(listNotesQuerySchema.safeParse({ search: "fine" }).success).to.equal(
      true,
    );
  });
});
