import { headers } from "next/headers";
import UserModel from "@/app/auth/_models/UserModel";
import { AppError } from "@/lib/errors/AppError";

// Server only (it reads request headers). The client-safe helpers are in userNameUtils.ts.
// The capability check in createRpcHandler has already verified the session before a handler runs;
// these only turn the proxy's `x-user-id` header (the caller's saId) into an identity to store.

/** The caller's saId, for authored content and history, which outlive the login. */
export async function getCurrentUserSaId(): Promise<string> {
  const headerStore = await headers();
  const saId = headerStore.get("x-user-id");
  if (!saId) {
    throw new AppError({ message: "Authentication required", type: "AUTH_ERROR", statusCode: 401 });
  }
  return saId;
}

/** The caller's userName, for per-user records that are deleted with the user. The caller has already connected to the database. */
export async function getCurrentUserName(): Promise<string> {
  const saId = await getCurrentUserSaId();
  const user = await UserModel.findOne({ saId }).lean();
  if (!user) {
    throw new AppError({ message: "Authentication required", type: "AUTH_ERROR", statusCode: 401 });
  }
  return user.userName;
}
