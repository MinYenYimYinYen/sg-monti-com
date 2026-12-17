import type { AppState } from "@/store";

const selectUser = (state: AppState) => state.auth.user;
const selectIsAuthenticated = (state: AppState) => state.auth.isAuthenticated;
const selectIsInitialized = (state: AppState) => state.auth.isInitialized;
const selectInvalidCredentialsEntered = (state: AppState) => state.auth.invalidCredentialsEntered;
const selectPasswordResetRequestStatus = (state: AppState) => state.auth.passwordResetRequestStatus;
const selectCreateUserStatus = (state: AppState) => state.auth.createUserStatus;
const selectDeleteUserStatus = (state: AppState) => state.auth.deleteUserStatus;
const selectRegistrationEligibility = (state: AppState) => state.auth.registrationEligibility;
const selectCheckedIds = (state: AppState) => state.auth.checkedIds;
const selectAdminPendingUsers = (state: AppState) => state.auth.pendingAdminActions.pendingUsers;
const selectAdminPendingResets = (state: AppState) => state.auth.pendingAdminActions.pendingResets;
/** Every user, as loaded by `useUsers`. Empty until then, and for anyone without `users.read`. */
const selectUsers = (state: AppState) => state.auth.users;
/** Whether the session is a shared kiosk. Shapes the UI only: the server decides from the user document. */
const selectIsKiosk = (state: AppState) => !!state.auth.user?.isKiosk;

export const authSelect = {
  user: selectUser,
  isAuthenticated: selectIsAuthenticated,
  isInitialized: selectIsInitialized,
  invalidCredentialsEntered: selectInvalidCredentialsEntered,
  passwordResetRequestStatus: selectPasswordResetRequestStatus,
  createUserStatus: selectCreateUserStatus,
  deleteUserStatus: selectDeleteUserStatus,
  registrationEligibility: selectRegistrationEligibility,
  checkedIds: selectCheckedIds,
  adminPendingUsers: selectAdminPendingUsers,
  adminPendingResets: selectAdminPendingResets,
  users: selectUsers,
  isKiosk: selectIsKiosk,
};
