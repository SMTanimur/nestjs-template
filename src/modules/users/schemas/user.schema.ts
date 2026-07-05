import { Prop, Schema, SchemaFactory } from "@nestjs/mongoose";
import { HydratedDocument } from "mongoose";
import * as bcrypt from "bcrypt";

export type UserRole = "user" | "admin";

/**
 * User document. Field names are snake_case so they match the database keys
 * directly. The global snake_case plugin is also applied app-wide for any
 * camelCase stragglers.
 */
@Schema({
  timestamps: {
    createdAt: "created_at",
    updatedAt: "updated_at",
  },
})
export class User {
  @Prop({ type: String, required: true, unique: true, lowercase: true, trim: true })
  email!: string;

  /** bcrypt-hashed. select:false keeps it out of normal queries. */
  @Prop({ type: String, required: true, select: false })
  password_hash!: string;

  @Prop({ type: String, trim: true })
  name?: string;

  @Prop({ type: String, enum: ["user", "admin"] as const, default: "user" })
  role!: UserRole;

  @Prop({ type: Boolean, default: true })
  is_active!: boolean;

  @Prop({ type: Date, default: null })
  last_login_at?: Date | null;

  // Auto-managed by the timestamps option.
  created_at?: Date;
  updated_at?: Date;
}

export type UserDocument = HydratedDocument<User> & {
  comparePassword: (candidate: string) => Promise<boolean>;
};

export const userSchema = SchemaFactory.createForClass(User);

// Strip internal fields and the password hash from JSON responses.
userSchema.set("toJSON", {
  versionKey: false,
  transform: (_doc, ret) => {
    const r = ret as unknown as Record<string, unknown>;
    delete r.__v;
    delete r.password_hash;
    return r;
  },
});

/**
 * Hash the password whenever it changes. Runs on both create and update.
 */
userSchema.pre("save", function (next) {
  const doc = this as UserDocument;
  if (!doc.isModified("password_hash")) {
    return next();
  }
  bcrypt
    .genSalt(10)
    .then((salt) => bcrypt.hash(doc.password_hash, salt))
    .then((hash) => {
      doc.password_hash = hash;
      next();
    })
    .catch((err) => next(err as Error));
});

/**
 * Compare a candidate plaintext password against the stored hash.
 */
userSchema.methods.comparePassword = function (
  this: UserDocument,
  candidate: string
): Promise<boolean> {
  if (!this.password_hash) return Promise.resolve(false);
  return bcrypt.compare(candidate, this.password_hash);
};
