import type { User } from "@/app/auth/_types/User";
import type { EmployeeCore } from "@/app/realGreen/employee/types/EmployeeTypes";

/**
 * A person a manager can assign a deck to: a user joined to their employee record
 * (`employee.employeeId === user.saId`). A user with no employee, such as a kiosk with a made-up
 * saId, is not a learner. The shape belongs to the assignments screen, so it lives in `learn`.
 */
export type Learner = {
  user: Pick<User, "userName" | "firstName" | "lastName" | "saId">;
  employee: Pick<EmployeeCore, "employeeId" | "active">;
};
