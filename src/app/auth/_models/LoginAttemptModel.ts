import { Schema } from "mongoose";
import { createModel } from "@/lib/mongoose/createModel";
import { LOGIN_THROTTLE } from "@/app/auth/_lib/authConst";

/** One failed password check from one IP. Mongo deletes each after the window, so the count is what is left. */
export interface LoginAttemptDoc {
  ip: string;
  createdAt: Date;
}

const LoginAttemptSchema = new Schema<LoginAttemptDoc>({
  ip: { type: String, required: true, index: true },
  createdAt: { type: Date, required: true, default: () => new Date() },
});

LoginAttemptSchema.index({ createdAt: 1 }, { expireAfterSeconds: LOGIN_THROTTLE.IP_WINDOW_MINUTES * 60 });

export const LoginAttemptModel = createModel<LoginAttemptDoc>("LoginAttempt", LoginAttemptSchema);
