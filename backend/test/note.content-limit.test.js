import { expect } from "chai";
import sinon from "sinon";
import Note, { NOTE_CONTENT_MAX } from "../src/models/Note.js";
import AppError from "../src/utils/AppError.js";
import * as noteService from "../src/services/noteService.js";

const USER_ID = 1;
const NOTE_ID = "8ca78932-558e-42af-b9e8-804be492faba";

// The sanitizer escapes ">" to "&gt;" (4 characters), so 30000 characters become 120000
const EXPANDING_CONTENT = ">".repeat(30000);

const getError = async (fn) => {
  try {
    await fn();
  } catch (error) {
    return error;
  }
  return null;
};

describe("note content size after sanitization", () => {
  afterEach(() => sinon.restore());

  it("rejects create with 400 when sanitized content exceeds the limit", async () => {
    const create = sinon.stub(Note, "create");

    const error = await getError(() =>
      noteService.createNote(USER_ID, {
        title: "T",
        content: EXPANDING_CONTENT,
      }),
    );

    expect(error).to.be.instanceOf(AppError);
    expect(error.statusCode).to.equal(400);
    expect(create.called).to.equal(false);
  });

  it("rejects update with 400 when sanitized content exceeds the limit", async () => {
    const update = sinon.stub(Note, "update");

    const error = await getError(() =>
      noteService.updateNote(USER_ID, NOTE_ID, { content: EXPANDING_CONTENT }),
    );

    expect(error).to.be.instanceOf(AppError);
    expect(error.statusCode).to.equal(400);
    expect(update.called).to.equal(false);
  });

  it("accepts content that is exactly at the limit", async () => {
    const create = sinon.stub(Note, "create").callsFake(async (data) => ({
      id: NOTE_ID,
      title: data.title,
      content: data.content,
      createdAt: new Date(),
      updatedAt: new Date(),
    }));

    const result = await noteService.createNote(USER_ID, {
      title: "T",
      content: "a".repeat(NOTE_CONTENT_MAX),
    });

    expect(create.calledOnce).to.equal(true);
    expect(result.content).to.have.lengthOf(NOTE_CONTENT_MAX);
  });
});
