import { fn, col } from "sequelize";


export const BLOCK_TAG_PATTERN =
  "</?(p|br|hr|div|li|ul|ol|h1|h2|h3|blockquote|pre)\\y[^>]*>";

export const ANY_TAG_PATTERN = "<[^>]*>";


export const HTML_ENTITIES = [
  ["&lt;", "<"],
  ["&gt;", ">"],
  ["&quot;", '"'],
  ["&amp;", "&"],
];

/**
 * @returns {import('sequelize').Utils.Fn}
 */
export const visibleContentText = () => {
  const withoutBlockTags = fn(
    "regexp_replace",
    col("content"),
    BLOCK_TAG_PATTERN,
    " ",
    "gi",
  );
  const withoutTags = fn(
    "regexp_replace",
    withoutBlockTags,
    ANY_TAG_PATTERN,
    "",
    "g",
  );
  return HTML_ENTITIES.reduce(
    (expression, [entity, character]) =>
      fn("replace", expression, entity, character),
    withoutTags,
  );
};
