import UserModel from "@/app/auth/_models/UserModel";
import { getCurrentUserSaId } from "@/app/auth/_lib/currentUserServer";
import { verifyUserCredentials } from "@/app/auth/_lib/verifyUserCredentials";
import { confirmSuperUser, loadEffectiveCapabilities } from "@/app/permission/_lib/capabilityLoaders";
import { AppError } from "@/lib/errors/AppError";
import { can } from "@/permission/can";
import { hasCapability, type Capability } from "@/permission/PermissionTypes";
import type { SubmitterCredentials } from "@/app/equipment/maintenanceRequest/MaintenanceRequestTypes";

function refused(message: string): AppError {
  return new AppError({ message, type: "VALIDATION_ERROR", statusCode: 400 });
}

/**
 * The saId to record as the author of an act (filing a request, closing an issue). On a normal
 * session that is the signed-in user. A kiosk session is shared, so the person typed in their own
 * credentials, checked here (the kiosk flag comes from the user document, never from the client)
 * and held to `required`. No session is created. `verb` finishes the sentences shown on a refusal.
 */
export async function resolveAuthorSaId({
  credentials,
  required,
  verb,
}: {
  credentials: SubmitterCredentials | undefined;
  required: Capability;
  verb: string;
}): Promise<string> {
  const sessionSaId = await getCurrentUserSaId();
  const sessionUser = await UserModel.findOne({ saId: sessionSaId }).select("isKiosk").lean();
  if (!sessionUser?.isKiosk) return sessionSaId;

  if (!credentials) throw refused(`Enter your own user name and password to ${verb}.`);

  const person = await verifyUserCredentials(credentials);
  if (person.isKiosk || person.mustChangePassword) {
    throw refused(`That account cannot ${verb} here. Sign in on your own device first.`);
  }

  const capabilities = await loadEffectiveCapabilities(person.userName);
  const isSuperUserConfirmed = !!person.isSuperUser && (await confirmSuperUser(person.userName));
  const allowed = hasCapability({ required, identity: person, isSuperUserConfirmed, capabilities });
  if (!allowed) throw refused(`That user is not allowed to ${verb}.`);

  return person.saId;
}

/** The author of a new request. */
export function resolveReportedBySaId(credentials: SubmitterCredentials | undefined): Promise<string> {
  return resolveAuthorSaId({
    credentials,
    required: can.maintenanceRequests.write,
    verb: "submit maintenance requests",
  });
}
