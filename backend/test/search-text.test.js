import { expect } from "chai";
import {
  BLOCK_TAG_PATTERN,
  ANY_TAG_PATTERN,
  HTML_ENTITIES,
  visibleContentText,
} from "../src/utils/searchText.js";


const toJsRegExp = (pattern, flags) =>
  new RegExp(pattern.replaceAll("\\y", "\\b"), flags);


const visibleText = (html) => {
  const withoutBlocks = html.replace(toJsRegExp(BLOCK_TAG_PATTERN, "gi"), " ");
  const withoutTags = withoutBlocks.replace(
    toJsRegExp(ANY_TAG_PATTERN, "g"),
    "",
  );
  return HTML_ENTITIES.reduce(
    (text, [entity, character]) => text.replaceAll(entity, character),
    withoutTags,
  );
};

describe("visibleContentText SQL expression", () => {
  it("strips block tags, then other tags, then decodes entities (with &amp; last)", () => {
    const entities = [];
    let current = visibleContentText();
    while (current.fn === "replace") {
      entities.push(current.args[1]);
      current = current.args[0];
    }

    expect(entities).to.deep.equal(["&amp;", "&quot;", "&gt;", "&lt;"]);

    expect(current.fn).to.equal("regexp_replace");
    expect(current.args.slice(1)).to.deep.equal([ANY_TAG_PATTERN, "", "g"]);

    const inner = current.args[0];
    expect(inner.fn).to.equal("regexp_replace");
    expect(inner.args[0].col).to.equal("content");
    expect(inner.args.slice(1)).to.deep.equal([BLOCK_TAG_PATTERN, " ", "gi"]);
  });
});

describe("visible text extraction", () => {
  it("joins words split by inline tags", () => {
    expect(visibleText("<p>milk<strong>shake</strong></p>")).to.include(
      "milkshake",
    );
    expect(visibleText("<p>a<em>b</em><u>c</u></p>")).to.include("abc");
  });

  it("separates words across block tags and line breaks", () => {
    expect(visibleText("<p>milk</p><p>shake</p>")).to.not.include("milkshake");
    expect(visibleText("milk<br>shake")).to.not.include("milkshake");
    expect(visibleText("milk<br/>shake")).to.not.include("milkshake");
    expect(visibleText("<ul><li>one</li><li>two</li></ul>")).to.not.include(
      "onetwo",
    );
    expect(visibleText("<pre>a</pre>b")).to.not.include("ab");
  });

  it("never exposes tag or attribute names", () => {
    const text = visibleText(
      '<a href="https://example.com" rel="noopener noreferrer" target="_blank">link</a>',
    );

    expect(text).to.equal("link");
  });

  it("decodes entities once, in the right order", () => {
    expect(visibleText("AT&amp;T")).to.equal("AT&T");
    expect(visibleText("&amp;lt;")).to.equal("&lt;");
    expect(visibleText("a &lt; b")).to.equal("a < b");
  });

  it("keeps escaped angle brackets as text instead of treating them as tags", () => {
    expect(visibleText("&lt;b&gt;bold&lt;/b&gt;")).to.equal("<b>bold</b>");
  });
});
