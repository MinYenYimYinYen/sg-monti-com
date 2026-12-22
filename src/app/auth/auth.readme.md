# Authentication Architecture

This project implements a robust, secure, and scalable authentication system using **Next.js App Router**, **Redux Toolkit**, and **JWTs** stored in **HttpOnly Cookies**.

## 1. High-Level Overview

The system follows a **"Defense in Depth"** strategy:
1.  **Edge Layer (`proxy.ts`)**: Acts as the first line of defense. It performs an "Optimistic Check" on the Access Token and redirects unauthenticated users before they hit the application.
2.  **Client Layer (`useAuth`, `AuthGuard`)**: Manages UI state (Redux) and handles 401 automatic refreshes transparently.
3.  **Server Layer (`route.ts`, `assertCapability`)**: The "Authoritative Check". Verifies tokens, checks the user's capabilities, and manages the Refresh Token rotation. What a user may do is decided by capabilities, see `src/permission/permission.readme.md`. There is no stored role: a new user holds no capabilities and is "pending" until an administrator assigns some (see the pending screen section in the permission readme).

## 2. Key Components

### A. State Management (Client)
*   **Slice**: `src/app/auth/authSlice.ts`
    *   Manages `user`, `isAuthenticated`, and `registrationEligibility`.
    *   Uses `customCondition` to prevent duplicate requests.
*   **Hook**: `src/app/auth/_hooks/useAuth.ts`
    *   Exposes actions: `login`, `logout`, `register`, `checkEligibility`.
    *   **Rule**: Does NOT expose selectors (components must select data directly).

### B. API & Security (Server)
*   **Route Handler**: `src/app/auth/api/route.ts`
    *   Implements the RPC pattern defined in `AuthContract.ts`.
    *   Handles `login`, `register`, `logout`, `refresh`, `checkEligibility`.
*   **Tokens**:
    *   **Access Token**: Short-lived (15m). Used for API access.
    *   **Refresh Token**: Long-lived (7d). Used to get new Access Tokens.
    *   **Storage**: `HttpOnly`, `Secure`, `SameSite` Cookies.
*   **Capability Assertion**: `src/app/auth/_lib/assertCapability.ts`
    *   Called by `createRpcHandler` for every op, with the op's `capability`.
    *   Verifies the access token cookie and decides through `evaluateCapability`.

### C. The Proxy (Edge Middleware)
*   **File**: `src/proxy.ts` (exported via `src/middleware.ts` if needed, or auto-detected in Next.js 16).
*   **Function**:
    *   Protects private routes (redirects to `/auth/login`).
    *   Redirects authenticated users away from public routes (e.g., Login -> Home).
    *   Injects an `x-user-id` header for downstream Server Components.
    *   Confines a user whose token says `hasCapabilities: false` to `/auth/applied`.

### D. Automatic Refresh (Client Interceptor)
*   **File**: `src/lib/api/api.ts`
*   **Logic**:
    *   Intercepts `401 Unauthorized` responses.
    *   Uses a **Mutex** to prevent multiple parallel refresh requests.
    *   Calls `/auth/api` (op: `refresh`) to get new cookies.
    *   Retries the original request automatically.

## 3. Workflows

### Login
1.  User submits form (`LoginPage`).
2.  `useAuth.login` dispatches thunk.
3.  API verifies credentials -> Sets Cookies -> Returns User.
4.  Redux updates `isAuthenticated: true`.
5.  `LoginPage` detects state change -> Redirects to Dashboard.

### Registration (2-Step)
1.  **Step 1**: User enters SA ID & Email.
    *   `checkEligibility` checks if ID exists and is not taken.
2.  **Step 2**: User enters Profile & Password.
    *   `register` creates user -> Sets Cookies -> Returns User.

### Logout
1.  `useAuth.logout` dispatches thunk.
2.  API clears Cookies.
3.  Redux resets state.
4.  `NavBar` updates to show "Login" button.

**Logout page** (`/auth/logout`): runs the same `useAuth.logout` on load, then hard-redirects to `/auth/login`. It is registered with Intuit as the QuickBooks Disconnect URL. It is listed in `AUTH_CONST.OPEN_PATHS` (checked in `proxy.ts` before the auth gates) because, being under the public `/auth` prefix, a signed-in user would otherwise be redirected home before it could run.

### Login throttling
Every password check (`login` and the kiosk sign-in, which both call `verifyUserCredentials`) is limited two ways. The numbers are `LOGIN_THROTTLE` in `_lib/authConst.ts`; the arithmetic is `_lib/loginThrottleLogic.ts`.
*   **Per account (backoff)**: `failedLoginCount` and `lastFailedLoginAt` on the user. After the nth failure in a row the account must wait `min(2^(n-1), 30)` seconds; from 10 failures it is locked for 15 minutes. A success clears both. While waiting, the password is not checked and the refusal reads the same as a wrong password, plus "Try again in N seconds." An unknown user name counts against the IP only, so the response never says which names exist.
*   **Per IP**: each failure writes a `LoginAttempt` (`_models/LoginAttemptModel.ts`), which Mongo deletes after 15 minutes. An IP with 30 or more in that window is refused. It is generous because the whole shop shares one address.
*   **Cookies are untouched.** They are set only in the `login` and `refresh` handlers, after the check passes.

**Client IP** (`_lib/getClientIp.ts`): `x-real-ip`, else the first entry of `x-forwarded-for`, else the shared key `"unknown"` (local dev). This is safe only because Vercel is the one thing in front of the app and overwrites both headers, so a caller cannot spoof them.

**If a proxy or CDN (Cloudflare or another) is ever put in front of Vercel**, look at this first. `x-real-ip` and the head of `x-forwarded-for` would then be the proxy's address, so every user would share one IP bucket and 30 failures from anyone would lock everyone out. Change `getClientIp` to read the proxy's own header (Cloudflare: `cf-connecting-ip`) and trust it only for requests that really came through the proxy, otherwise a caller can set it themselves. Then re-check `IP_MAX_FAILURES`. The per-account backoff does not depend on the IP and needs no change.

## 4. Usage Guide

### Protecting a Client Page
Wrap the content (or layout) with `AuthGuard`:
```tsx
import AuthGuard from "@/app/auth/_components/AuthGuard";

export default function ProtectedPage() {
  return (
    <AuthGuard>
      <DashboardContent />
    </AuthGuard>
  );
}
```

### Protecting a Server Route/Action
Declare a `capability` on the op in an RPC route (`createRpcHandler` enforces it). Outside an RPC handler, call `assertCapability` directly:
```typescript
import { assertCapability } from "@/app/auth/_lib/assertCapability";
import { can } from "@/permission/can";

export async function GET() {
  await assertCapability(can.holidays.read); // Throws 401 or 403 if failed
  // ... business logic
}
```

### Accessing User Data (Client)
```tsx
import { useSelector } from "react-redux";
import { authSelect } from "@/app/auth/authSelect";

const user = useSelector(authSelect.user);
```

Selectors live in `src/app/auth/authSelect.ts`, like every other feature, not in the slice.

### Listing every user (Client)
`getAllUsers` returns each user as a `User` with no password hash (it needs `users.read`, because the list carries emails). A screen that must name or choose people calls `useUsers()` (`_hooks/useUsers.ts`, inside its `users.read` gate) and reads `useSelector(authSelect.users)`. The list follows `createUser` and `deleteUser`, and is cleared on logout.
