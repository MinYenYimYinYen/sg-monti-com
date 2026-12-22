export interface User {
  email: string;
  firstName: string;
  lastName: string;
  userName: string;
  saId: string;
  mustChangePassword?: boolean;
  /** Set in Compass only; no app route writes it. The server confirms it against the document. */
  isSuperUser?: boolean;
  /** Set only by the superuser-only create op. Shared-device account with a made-up saId. */
  isKiosk?: boolean;
}

export interface UserWithPW extends User {
  password: string;
  /** Password failures in a row since the last success. Absent means 0. Server only, never sent to the client. */
  failedLoginCount?: number;
  lastFailedLoginAt?: Date;
}
