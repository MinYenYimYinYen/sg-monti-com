import type { User } from "@/app/auth/_types/User";
import type { EmployeeCore } from "@/app/realGreen/employee/types/EmployeeTypes";
import type { Learner } from "@/app/learn/admin/_lib/learnerTypes";

/**
 * Inner-joins users to employees on `employee.employeeId === user.saId`, sorted by last name then
 * first name. A user with no employee is left out. An inactive employee (someone who has left) is
 * left out too, unless their user is in `keepUserNames`: a manager must still be able to see and
 * remove the assignments of someone who has since left.
 */
export function joinLearners({
  users,
  employees,
  keepUserNames,
}: {
  users: readonly Pick<User, "userName" | "firstName" | "lastName" | "saId">[];
  employees: readonly Pick<EmployeeCore, "employeeId" | "active">[];
  keepUserNames: ReadonlySet<string>;
}): Learner[] {
  const employeeByEmployeeId = new Map(employees.map((employee) => [employee.employeeId, employee] as const));

  const learners: Learner[] = [];
  for (const user of users) {
    const employee = employeeByEmployeeId.get(user.saId);
    if (!employee) continue;
    if (!employee.active && !keepUserNames.has(user.userName)) continue;
    learners.push({ user, employee });
  }

  return learners.sort(
    (first, second) =>
      first.user.lastName.localeCompare(second.user.lastName, undefined, { sensitivity: "base" }) ||
      first.user.firstName.localeCompare(second.user.firstName, undefined, { sensitivity: "base" }) ||
      first.user.userName.localeCompare(second.user.userName, undefined, { sensitivity: "base" }),
  );
}
