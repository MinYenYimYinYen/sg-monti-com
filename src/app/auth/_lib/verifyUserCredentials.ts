import bcrypt from "bcrypt";
import UserModel from "@/app/auth/_models/UserModel";
import { LoginAttemptModel } from "@/app/auth/_models/LoginAttemptModel";
import { UserWithPW } from "@/app/auth/_types/User";
import { LOGIN_THROTTLE } from "@/app/auth/_lib/authConst";
import { getClientIp } from "@/app/auth/_lib/getClientIp";
import { accountWaitMs, isIpBlocked, tryAgainMessage } from "@/app/auth/_lib/loginThrottleLogic";
import { exactMatchIgnoreCase } from "@/app/auth/_lib/userNameUtils";
import { AppError } from "@/lib/errors/AppError";
import connectToMongoDB from "@/lib/mongoose/connectToMongoDB";
import { cleanMongoObject } from "@/lib/mongoose/cleanMongoObj";

// Server only. Checks a userName and password without creating a session, so a shared kiosk can
// name the author of one action and stay signed in as itself. `login` uses it too.
// Throttled per account (backoff) and per IP, see "Login throttling" in auth.readme.md.

function refused(message: string): AppError {
  return new AppError({ message, type: "AUTH_ERROR", statusCode: 401 });
}

/** The user (password hash included, so never return it to a client). The same error for an unknown name and a wrong password. */
export async function verifyUserCredentials({
  userName,
  password,
}: {
  userName: string;
  password: string;
}): Promise<UserWithPW> {
  await connectToMongoDB();

  const ip = await getClientIp();
  const windowStart = new Date(Date.now() - LOGIN_THROTTLE.IP_WINDOW_MINUTES * 60 * 1000);
  const recentIpFailures = await LoginAttemptModel.countDocuments({ ip, createdAt: { $gte: windowStart } });
  if (isIpBlocked(recentIpFailures)) {
    throw refused(`Too many failed sign-ins from this location. Try again in ${LOGIN_THROTTLE.IP_WINDOW_MINUTES} minutes.`);
  }

  const userDoc = await UserModel.findOne({ userName: { $regex: exactMatchIgnoreCase(userName) } }).lean();
  const user = userDoc ? (cleanMongoObject(userDoc) as UserWithPW) : null;

  if (user) {
    const waitMs = accountWaitMs({
      failedCount: user.failedLoginCount ?? 0,
      lastFailedAt: user.lastFailedLoginAt ? new Date(user.lastFailedLoginAt) : undefined,
      now: new Date(),
    });
    if (waitMs > 0) throw refused(`Invalid credentials. ${tryAgainMessage(waitMs)}`);
  }

  if (!user || !(await bcrypt.compare(password, user.password))) {
    await LoginAttemptModel.create({ ip });
    if (user) {
      await UserModel.updateOne(
        { saId: user.saId },
        { $inc: { failedLoginCount: 1 }, $set: { lastFailedLoginAt: new Date() } },
      );
    }
    throw refused("Invalid credentials");
  }

  if (user.failedLoginCount || user.lastFailedLoginAt) {
    await UserModel.updateOne({ saId: user.saId }, { $unset: { failedLoginCount: "", lastFailedLoginAt: "" } });
  }

  // Throttle bookkeeping is server only; the caller may hand this user on.
  const { failedLoginCount: _count, lastFailedLoginAt: _at, ...rest } = user;
  return rest;
}
