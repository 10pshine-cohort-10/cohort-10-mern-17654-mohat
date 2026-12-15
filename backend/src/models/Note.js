import { DataTypes } from "sequelize";
import sequelize from "../config/db.js";
import User from "./User.js";


export const NOTE_TITLE_MAX = 200;
export const NOTE_CONTENT_MAX = 100000;

const Note = sequelize.define(
  "Note",
  {
    id: {
      type: DataTypes.UUID,
      defaultValue: DataTypes.UUIDV4,
      primaryKey: true,
    },
    title: {
      type: DataTypes.STRING(NOTE_TITLE_MAX),
      allowNull: false,
      validate: { notEmpty: true },
    },
    content: {
      type: DataTypes.TEXT,
      allowNull: false,
      defaultValue: "",
      validate: { len: [0, NOTE_CONTENT_MAX] },
    },
    userId: {
      type: DataTypes.INTEGER,
      allowNull: false,
    },
  },
  {
    tableName: "notes",
    timestamps: true,
    
    indexes: [{ fields: ["userId", { name: "updatedAt", order: "DESC" }] }],
  },
);

User.hasMany(Note, {
  foreignKey: { name: "userId", allowNull: false },
  onDelete: "CASCADE",
});
Note.belongsTo(User, { foreignKey: "userId" });

export default Note;
