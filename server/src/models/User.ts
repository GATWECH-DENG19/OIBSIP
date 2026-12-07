import mongoose, { Document, Model, Schema } from "mongoose";
import { USER_ROLES, UserRole } from "../constants/orderStatus";

export interface IUser extends Document {
  name: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  isEmailVerified: boolean;
  emailVerificationToken?: string;
  resetPasswordToken?: string;
  resetPasswordExpires?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const userSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true },
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
    },
    passwordHash: { type: String, required: true, select: false },
    role: {
      type: String,
      enum: Object.values(USER_ROLES),
      default: USER_ROLES.USER,
    },
    isEmailVerified: { type: Boolean, default: false },
    emailVerificationToken: {
      type: String,
      select: false,
      index: true,
      sparse: true,
    },
    resetPasswordToken: {
      type: String,
      select: false,
      index: true,
      sparse: true,
    },
    resetPasswordExpires: { type: Date, select: false },
  },
  { timestamps: true }
);

export const User: Model<IUser> =
  (mongoose.models.User as Model<IUser> | undefined) ??
  mongoose.model<IUser>("User", userSchema);