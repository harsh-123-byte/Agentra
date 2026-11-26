import "server-only";
import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";

export interface ISkill extends Document {
  userId: Types.ObjectId;
  name: string;
  description: string;
  instructionsMarkdown: string;
  createdAt: Date;
  updatedAt: Date;
}

const SkillSchema = new Schema<ISkill>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 400,
    },
    instructionsMarkdown: {
      type: String,
      required: true,
      maxlength: 20000,
    },
  },
  { timestamps: true }
);

SkillSchema.index({ userId: 1, updatedAt: -1 });

export const SkillModel: Model<ISkill> =
  mongoose.models.Skill ?? mongoose.model<ISkill>("Skill", SkillSchema);
