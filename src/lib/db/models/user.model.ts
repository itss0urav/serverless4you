import { model, Model, models, Schema, Document } from "mongoose";
import { nanoid } from "nanoid";

export interface IUser {
  userId: string;
  name: string;
  email: string;
  phoneNumber: string;
  password: string;
}

export interface IUserDocument extends IUser, Document { }

const userSchema = new Schema<IUserDocument>(
  {
    userId: { type: String, required: true, unique: true, default: () => nanoid() },
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    phoneNumber: { type: String, required: true },
    password: { type: String, required: true, select: false },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, ret: Record<string, unknown>) => {
        delete ret._id;
        delete ret.__v;
        delete ret.password;
        return ret;
      },
    },
  }
);

export const UserModel: Model<IUserDocument> = models.User || model("User", userSchema);
