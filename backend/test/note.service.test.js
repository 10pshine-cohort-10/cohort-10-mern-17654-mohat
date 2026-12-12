import { expect } from "chai";
import sinon from "sinon";
import Note from "../src/models/Note.js";
import AppError from "../src/utils/AppError.js";
import * as noteService from "../src/services/noteService.js";
import * as noteController from "../src/controllers/noteController.js";

const USER_ID = 1;
const NOTE_ID = "8ca78932-558e-42af-b9e8-804be492faba";
const CREATED = new Date("2026-12-01T10:00:00Z");
const UPDATED = new Date("2026-12-02T10:00:00Z");

const dbNote = (overrides = {}) => ({
  id: NOTE_ID,
  title: "Title",
  content: "<p>Body</p>",
  userId: USER_ID,
  createdAt: CREATED,
  updatedAt: UPDATED,
  ...overrides,
});

const getError = async (fn) => {
  try {
    await fn();
  } catch (error) {
    return error;
  }
  return null;
};

const mockRes = () => {
  const res = {};
  res.status = sinon.stub().returns(res);
  res.json = sinon.stub().returns(res);
  res.send = sinon.stub().returns(res);
  return res;
};

describe("noteService", () => {
  afterEach(() => sinon.restore());

  describe("createNote", () => {
    it("sanitizes content, saves the owner id and never exposes userId", async () => {
      const create = sinon
        .stub(Note, "create")
        .callsFake(async (data) => dbNote(data));

      const result = await noteService.createNote(USER_ID, {
        title: "T",
        content: "<p>ok</p><script>alert(1)</script>",
      });

      const saved = create.firstCall.args[0];
      expect(saved.userId).to.equal(USER_ID);
      expect(saved.content).to.equal("<p>ok</p>");
      expect(result.content).to.equal("<p>ok</p>");
      expect(result).to.not.have.property("userId");
    });
  });

  describe("listNotes", () => {
    it("scopes the query to the user and calculates offset and totalPages", async () => {
      const findAndCountAll = sinon
        .stub(Note, "findAndCountAll")
        .resolves({ rows: [dbNote()], count: 45 });

      const result = await noteService.listNotes(USER_ID, {
        page: 3,
        limit: 20,
      });

      const options = findAndCountAll.firstCall.args[0];
      expect(options.where).to.deep.equal({ userId: USER_ID });
      expect(options.limit).to.equal(20);
      expect(options.offset).to.equal(40);
      expect(options.attributes).to.not.include("content");
      expect(result.pagination).to.deep.equal({
        page: 3,
        limit: 20,
        total: 45,
        totalPages: 3,
      });
    });

    it("returns notes without content or userId", async () => {
      sinon
        .stub(Note, "findAndCountAll")
        .resolves({ rows: [dbNote()], count: 1 });

      const result = await noteService.listNotes(USER_ID, {
        page: 1,
        limit: 20,
      });

      expect(result.notes[0]).to.not.have.property("content");
      expect(result.notes[0]).to.not.have.property("userId");
      expect(result.notes[0].id).to.equal(NOTE_ID);
    });

    it("handles an empty list", async () => {
      sinon.stub(Note, "findAndCountAll").resolves({ rows: [], count: 0 });

      const result = await noteService.listNotes(USER_ID, {
        page: 1,
        limit: 20,
      });

      expect(result.notes).to.deep.equal([]);
      expect(result.pagination.totalPages).to.equal(0);
    });
  });

  describe("getNoteById", () => {
    it("looks the note up by id AND owner", async () => {
      const findOne = sinon.stub(Note, "findOne").resolves(dbNote());

      const result = await noteService.getNoteById(USER_ID, NOTE_ID);

      expect(findOne.firstCall.args[0]).to.deep.equal({
        where: { id: NOTE_ID, userId: USER_ID },
      });
      expect(result.id).to.equal(NOTE_ID);
      expect(result).to.not.have.property("userId");
    });

    it("throws 404 when the note is missing or belongs to someone else", async () => {
      sinon.stub(Note, "findOne").resolves(null);

      const error = await getError(() =>
        noteService.getNoteById(USER_ID, NOTE_ID),
      );

      expect(error).to.be.instanceOf(AppError);
      expect(error.statusCode).to.equal(404);
    });
  });

  describe("updateNote", () => {
    it("updates only the provided fields, scoped to the owner", async () => {
      const update = sinon
        .stub(Note, "update")
        .resolves([1, [dbNote({ title: "New" })]]);

      const result = await noteService.updateNote(USER_ID, NOTE_ID, {
        title: "New",
      });

      const [values, options] = update.firstCall.args;
      expect(values).to.deep.equal({ title: "New" });
      expect(options).to.deep.equal({
        where: { id: NOTE_ID, userId: USER_ID },
        returning: true,
      });
      expect(result.title).to.equal("New");
    });

    it("sanitizes updated content", async () => {
      const update = sinon.stub(Note, "update").resolves([1, [dbNote()]]);

      await noteService.updateNote(USER_ID, NOTE_ID, {
        content: "<p>x</p><script>alert(1)</script>",
      });

      expect(update.firstCall.args[0]).to.deep.equal({ content: "<p>x</p>" });
    });

    it("throws 404 when no row matched", async () => {
      sinon.stub(Note, "update").resolves([0, []]);

      const error = await getError(() =>
        noteService.updateNote(USER_ID, NOTE_ID, { title: "x" }),
      );

      expect(error.statusCode).to.equal(404);
    });
  });

  describe("deleteNote", () => {
    it("deletes by id AND owner", async () => {
      const destroy = sinon.stub(Note, "destroy").resolves(1);

      await noteService.deleteNote(USER_ID, NOTE_ID);

      expect(destroy.firstCall.args[0]).to.deep.equal({
        where: { id: NOTE_ID, userId: USER_ID },
      });
    });

    it("throws 404 when nothing was deleted", async () => {
      sinon.stub(Note, "destroy").resolves(0);

      const error = await getError(() =>
        noteService.deleteNote(USER_ID, NOTE_ID),
      );

      expect(error).to.be.instanceOf(AppError);
      expect(error.statusCode).to.equal(404);
    });
  });
});

describe("noteController", () => {
  afterEach(() => sinon.restore());

  const authReq = (extra = {}) => ({ user: { id: USER_ID }, ...extra });

  it("createNote responds with 201 and the note", async () => {
    sinon.stub(Note, "create").callsFake(async (data) => dbNote(data));
    const res = mockRes();
    const next = sinon.stub();

    await noteController.createNote(
      authReq({ body: { title: "T", content: "<p>x</p>" } }),
      res,
      next,
    );

    expect(res.status.calledOnceWithExactly(201)).to.equal(true);
    expect(res.json.firstCall.args[0].data.note.title).to.equal("T");
    expect(next.called).to.equal(false);
  });

  it("listNotes responds with 200 and pagination", async () => {
    sinon
      .stub(Note, "findAndCountAll")
      .resolves({ rows: [dbNote()], count: 1 });
    const res = mockRes();
    const next = sinon.stub();

    await noteController.listNotes(
      authReq({ validated: { query: { page: 1, limit: 20 } } }),
      res,
      next,
    );

    expect(res.status.calledOnceWithExactly(200)).to.equal(true);
    expect(res.json.firstCall.args[0].data.pagination.total).to.equal(1);
  });

  it("getNote responds with 200 and the note", async () => {
    sinon.stub(Note, "findOne").resolves(dbNote());
    const res = mockRes();
    const next = sinon.stub();

    await noteController.getNote(
      authReq({ validated: { params: { id: NOTE_ID } } }),
      res,
      next,
    );

    expect(res.status.calledOnceWithExactly(200)).to.equal(true);
    expect(res.json.firstCall.args[0].data.note.id).to.equal(NOTE_ID);
  });

  it("getNote forwards a 404 to next()", async () => {
    sinon.stub(Note, "findOne").resolves(null);
    const res = mockRes();
    const next = sinon.stub();

    await noteController.getNote(
      authReq({ validated: { params: { id: NOTE_ID } } }),
      res,
      next,
    );

    expect(next.firstCall.args[0].statusCode).to.equal(404);
    expect(res.status.called).to.equal(false);
  });

  it("updateNote responds with 200 and the updated note", async () => {
    sinon.stub(Note, "update").resolves([1, [dbNote({ title: "New" })]]);
    const res = mockRes();
    const next = sinon.stub();

    await noteController.updateNote(
      authReq({
        validated: { params: { id: NOTE_ID } },
        body: { title: "New" },
      }),
      res,
      next,
    );

    expect(res.status.calledOnceWithExactly(200)).to.equal(true);
    expect(res.json.firstCall.args[0].data.note.title).to.equal("New");
  });

  it("updateNote forwards a 404 to next()", async () => {
    sinon.stub(Note, "update").resolves([0, []]);
    const res = mockRes();
    const next = sinon.stub();

    await noteController.updateNote(
      authReq({ validated: { params: { id: NOTE_ID } }, body: { title: "x" } }),
      res,
      next,
    );

    expect(next.firstCall.args[0].statusCode).to.equal(404);
  });

  it("deleteNote responds with 204 and no body", async () => {
    sinon.stub(Note, "destroy").resolves(1);
    const res = mockRes();
    const next = sinon.stub();

    await noteController.deleteNote(
      authReq({ validated: { params: { id: NOTE_ID } } }),
      res,
      next,
    );

    expect(res.status.calledOnceWithExactly(204)).to.equal(true);
    expect(res.send.calledOnce).to.equal(true);
    expect(res.json.called).to.equal(false);
  });

  it("deleteNote forwards a 404 to next()", async () => {
    sinon.stub(Note, "destroy").resolves(0);
    const res = mockRes();
    const next = sinon.stub();

    await noteController.deleteNote(
      authReq({ validated: { params: { id: NOTE_ID } } }),
      res,
      next,
    );

    expect(next.firstCall.args[0].statusCode).to.equal(404);
    expect(res.status.called).to.equal(false);
  });
});
