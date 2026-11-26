import "server-only";
import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";

export interface IMemory extends Document {
  userId: Types.ObjectId;
  title: string;
  description: string;
  content: string;
  createdAt: Date;
  updatedAt: Date;
}

const MemorySchema = new Schema<IMemory>(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 140,
    },
    description: {
      type: String,
      default: "",
      trim: true,
      maxlength: 400,
    },
    content: {
      type: String,
      required: true,
      maxlength: 20000,
    },
  },
  { timestamps: true }
);

MemorySchema.index({ userId: 1, updatedAt: -1 });

export const MemoryModel: Model<IMemory> =
  mongoose.models.Memory ?? mongoose.model<IMemory>("Memory", MemorySchema);
