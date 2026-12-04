import { createSlice } from "@reduxjs/toolkit";
import { User } from "@/app/auth/_types/User";
import { AuthContract } from "@/app/auth/_types/AuthContract";
import { AppState } from "@/store";
import { CheckedId } from "@/app/auth/_types/authTypes";
import { PasswordResetRequest } from "@/app/auth/_types/PasswordResetRequest";
import { createStandardThunk } from "@/store/reduxUtil/thunkFactories";
import type { UserSummary } from "@/permission/logic/userSummary";

type RequestStatus = "idle" | "pending" | "success" | "error";

export type PendingAdminActions = {
  pendingUsers: UserSummary[];
  pendingResets: PasswordResetRequest[];
};

// 1. STATE
type AuthState = {
  user: User | null;
  isAuthenticated: boolean;
  isInitialized: boolean;
  invalidCredentialsEntered: boolean;
  passwordResetRequestStatus: RequestStatus;
  createUserStatus: RequestStatus;
  deleteUserStatus: RequestStatus;

  // Admin State
  pendingAdminActions: PendingAdminActions;
  /** Every user, loaded by `useUsers` for screens that need to name or choose people. */
  users: User[];

  // Transient state for the Registration Flow
  registrationEligibility: CheckedId;
  // Cache of checked IDs to prevent redundant API calls
  checkedIds: Record<string, CheckedId>;
};

const initialState: AuthState = {
  user: null,
  isAuthenticated: false,
  isInitialized: false,
  invalidCredentialsEntered: false,
  passwordResetRequestStatus: "idle",
  createUserStatus: "idle",
  deleteUserStatus: "idle",
  pendingAdminActions: {
    pendingUsers: [],
    pendingResets: [],
  },
  users: [],
  registrationEligibility: null,
  checkedIds: {},
};

// 2. THUNKS

// A. Check Eligibility
const checkEligibility = createStandardThunk<
  AuthContract,
  "checkEligibility"
>({
  typePrefix: "auth/checkEligibility",
  apiPath: "/auth/api",
  opName: "checkEligibility",
  customCondition: (arg, { getState }) => {
    const state = getState() as AppState;
    return !state.auth.checkedIds[arg.params.saId];
  },
});

// B. Register
const register = createStandardThunk<AuthContract, "register">({
  typePrefix: "auth/register",
  apiPath: "/auth/api",
  opName: "register",
});

// C. Login
const login = createStandardThunk<AuthContract, "login">({
  typePrefix: "auth/login",
  apiPath: "/auth/api",
  opName: "login",
});

// D. Logout
const logout = createStandardThunk<AuthContract, "logout">({
  typePrefix: "auth/logout",
  apiPath: "/auth/api",
  opName: "logout",
});

// E. Check Auth (Session Restoration)
const checkAuth = createStandardThunk<AuthContract, "checkAuth">({
  typePrefix: "auth/checkAuth",
  apiPath: "/auth/api",
  opName: "checkAuth",
});

// F. Request Password Reset
const requestPasswordReset = createStandardThunk<
  AuthContract,
  "requestPasswordReset"
>({
  typePrefix: "auth/requestPasswordReset",
  apiPath: "/auth/api",
  opName: "requestPasswordReset",
});

// G. Get Pending Actions (Admin)
const getPendingActions = createStandardThunk<
  AuthContract,
  "getPendingActions"
>({
  typePrefix: "auth/getPendingActions",
  apiPath: "/auth/api",
  opName: "getPendingActions",
});

// H. Re-check Access (a pending user picks up an approval)
const recheckAccess = createStandardThunk<AuthContract, "recheckAccess">({
  typePrefix: "auth/recheckAccess",
  apiPath: "/auth/api",
  opName: "recheckAccess",
});

// I. Resolve Password Reset (Admin)
const resolvePasswordReset = createStandardThunk<
  AuthContract,
  "resolvePasswordReset"
>({
  typePrefix: "auth/resolvePasswordReset",
  apiPath: "/auth/api",
  opName: "resolvePasswordReset",
});

// J. Change Password (User)
const changePassword = createStandardThunk<AuthContract, "changePassword">({
  typePrefix: "auth/changePassword",
  apiPath: "/auth/api",
  opName: "changePassword",
});

// K. Confirm Password (Re-authentication for sensitive operations)
const confirmPassword = createStandardThunk<AuthContract, "confirmPassword">({
  typePrefix: "auth/confirmPassword",
  apiPath: "/auth/api",
  opName: "confirmPassword",
});

// L. Create User (Superuser)
const createUser = createStandardThunk<AuthContract, "createUser">({
  typePrefix: "auth/createUser",
  apiPath: "/auth/api",
  opName: "createUser",
});

// M. Delete User (Superuser)
const deleteUser = createStandardThunk<AuthContract, "deleteUser">({
  typePrefix: "auth/deleteUser",
  apiPath: "/auth/api",
  opName: "deleteUser",
});

// N. Get All Users (users.read)
const getAllUsers = createStandardThunk<AuthContract, "getAllUsers">({
  typePrefix: "auth/getAllUsers",
  apiPath: "/auth/api",
  opName: "getAllUsers",
});

// 3. SLICE
const authSlice = createSlice({
  name: "auth",
  initialState,
  reducers: {
    // Manual reset if needed (e.g., user cancels registration)
    resetEligibility: (state) => {
      state.registrationEligibility = null;
    },
    // If we need to manually set eligibility from the cache
    restoreEligibilityFromCache: (state, action: { payload: string }) => {
      const saId = action.payload;
      if (state.checkedIds[saId]) {
        state.registrationEligibility = state.checkedIds[saId];
      }
    },
    setInvalidCredentials: (state, action: { payload: boolean }) => {
      state.invalidCredentialsEntered = action.payload;
    },
    resetPasswordResetStatus: (state) => {
      state.passwordResetRequestStatus = "idle";
    },
    resetCreateUserStatus: (state) => {
      state.createUserStatus = "idle";
    },
    resetDeleteUserStatus: (state) => {
      state.deleteUserStatus = "idle";
    },
  },
  extraReducers: (builder) => {
    // Check Eligibility
    builder.addCase(checkEligibility.fulfilled, (state, action) => {
      state.registrationEligibility = action.payload;
      // Cache the result
      state.checkedIds[action.meta.arg.params.saId] = action.payload;
    });

    // Register
    builder.addCase(register.fulfilled, (state, action) => {
      // action.payload is User
      state.user = action.payload;
      state.isAuthenticated = true;
      state.registrationEligibility = null; // Cleanup
    });

    // Login
    builder.addCase(login.pending, (state) => {
      state.invalidCredentialsEntered = false;
    });
    builder.addCase(login.fulfilled, (state, action) => {
      // action.payload is User
      state.user = action.payload;
      state.isAuthenticated = true;
      state.invalidCredentialsEntered = false;
    });
    builder.addCase(login.rejected, (state) => {
      state.invalidCredentialsEntered = true;
    });

    // Logout
    builder.addCase(logout.fulfilled, (state) => {
      state.user = null;
      state.isAuthenticated = false;
      // Everyone's name and email must not stay in memory for the next person on a shared device.
      state.users = [];
      state.pendingAdminActions.pendingUsers = [];
      state.pendingAdminActions.pendingResets = [];
    });

    // Check Auth
    builder.addCase(checkAuth.pending, (state) => {
      state.isInitialized = false;
    });
    builder.addCase(checkAuth.fulfilled, (state, action) => {
      // action.payload is User
      state.user = action.payload;
      state.isAuthenticated = true;
      state.isInitialized = true;
    });
    builder.addCase(checkAuth.rejected, (state) => {
      state.user = null;
      state.isAuthenticated = false;
      state.isInitialized = true;
    });

    // Request Password Reset
    builder.addCase(requestPasswordReset.pending, (state) => {
      state.passwordResetRequestStatus = "pending";
    });
    builder.addCase(requestPasswordReset.fulfilled, (state) => {
      state.passwordResetRequestStatus = "success";
    });
    builder.addCase(requestPasswordReset.rejected, (state) => {
      state.passwordResetRequestStatus = "error";
    });

    // Get Pending Actions
    builder.addCase(getPendingActions.fulfilled, (state, action) => {
      // action.payload is { pendingUsers, pendingResets }
      state.pendingAdminActions = action.payload;
    });

    // Resolve Password Reset
    builder.addCase(resolvePasswordReset.fulfilled, (state, action) => {
      // Optimistic update: Remove the resolved request from the list
      state.pendingAdminActions.pendingResets =
        state.pendingAdminActions.pendingResets.filter(
          (r) => r.userName !== action.meta.arg.params.userName,
        );
    });

    // Change Password
    builder.addCase(changePassword.fulfilled, (state) => {
      if (state.user) {
        state.user.mustChangePassword = false;
      }
    });

    // Create User (superuser): the dialog reads this to show the result without checking the thunk.
    builder.addCase(createUser.pending, (state) => {
      state.createUserStatus = "pending";
    });
    builder.addCase(createUser.fulfilled, (state, action) => {
      state.createUserStatus = "success";
      // A user made from the Users screen appears in a list that is already loaded without a refetch.
      const created = action.payload;
      if (!state.users.some((user) => user.userName === created.userName)) state.users.push(created);
    });
    builder.addCase(createUser.rejected, (state) => {
      state.createUserStatus = "error";
    });

    // Delete User (superuser): the dialog reads the status; the deleted user also leaves the
    // admin inbox lists, which are loaded separately from the permission screens' user list.
    builder.addCase(deleteUser.pending, (state) => {
      state.deleteUserStatus = "pending";
    });
    builder.addCase(deleteUser.fulfilled, (state, action) => {
      state.deleteUserStatus = "success";
      const { userName } = action.payload;
      state.pendingAdminActions.pendingUsers = state.pendingAdminActions.pendingUsers.filter(
        (user) => user.userName !== userName,
      );
      state.pendingAdminActions.pendingResets = state.pendingAdminActions.pendingResets.filter(
        (request) => request.userName !== userName,
      );
      state.users = state.users.filter((user) => user.userName !== userName);
    });
    builder.addCase(deleteUser.rejected, (state) => {
      state.deleteUserStatus = "error";
    });

    // Get All Users: the list a screen reads through `authSelect.users`.
    builder.addCase(getAllUsers.fulfilled, (state, action) => {
      state.users = action.payload;
    });
  },
});

export const authActions = {
  ...authSlice.actions,
  checkEligibility,
  register,
  login,
  logout,
  checkAuth,
  requestPasswordReset,
  getPendingActions,
  recheckAccess,
  resolvePasswordReset,
  changePassword,
  confirmPassword,
  createUser,
  deleteUser,
  getAllUsers,
};
export default authSlice.reducer;
