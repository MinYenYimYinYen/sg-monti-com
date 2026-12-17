import bcrypt from "bcrypt";
import UserModel from "@/app/auth/_models/UserModel";
import { UserWithPW } from "@/app/auth/_types/User";
import { exactMatchIgnoreCase } from "@/app/auth/_lib/userNameUtils";
import { AppError } from "@/lib/errors/AppError";
import connectToMongoDB from "@/lib/mongoose/connectToMongoDB";
import { cleanMongoObject } from "@/lib/mongoose/cleanMongoObj";

// Server only. Checks a userName and password without creating a session, so a shared kiosk can
// name the author of one action and stay signed in as itself. `login` uses it too.

/** The user (password hash included, so never return it to a client). The same error for an unknown name and a wrong password. */
export async function verifyUserCredentials({
  userName,
  password,
}: {
  userName: string;
  password: string;
}): Promise<UserWithPW> {
  await connectToMongoDB();

  const userDoc = await UserModel.findOne({ userName: { $regex: exactMatchIgnoreCase(userName) } }).lean();
  const user = userDoc ? (cleanMongoObject(userDoc) as UserWithPW) : null;

  if (!user || !(await bcrypt.compare(password, user.password))) {
    throw new AppError({ message: "Invalid credentials", type: "AUTH_ERROR", statusCode: 401 });
  }
  return user;
}
