import { defineGroup } from "@/permission/defineGroup";

// Shop equipment and its maintenance. Only the verbs that some op checks are listed: no module has
// a `remove` op yet, so there is no `delete` verb. Add it with the first remove op.
export const equipmentGroup = defineGroup({
  key: "equipment",
  name: "Equipment",
  description: "Equipment, its parts, and the maintenance requests and repairs recorded against them",
  resources: {
    // `read` lists the kinds of equipment (Truck, Toro). `write` creates and renames them.
    equipmentClasses: { name: "Equipment classes", verbs: ["read", "write"] },
    // `read` lists the library of parts for every class. `write` adds, renames and moves a part
    // under another part of the same class.
    parts: { name: "Equipment parts", verbs: ["read", "write"] },
    // `read` lists every piece of equipment. `write` adds and edits equipment, and retires it.
    equipment: { name: "Equipment", verbs: ["read", "write"] },
    // `read` lists every tech's note. `write` files a note (a kiosk session also needs the author's
    // own credentials). A filed note is never edited; its status moves only under `maintenanceIssues.write`.
    maintenanceRequests: { name: "Maintenance requests", verbs: ["read", "write"] },
    // `read` lists every issue and the work recorded on it. `write` is the shop's: split a note into
    // issues, map each to equipment and a part, record the work done, and close it. It also lets the
    // shop acknowledge and close a tech's note, so a tech who files notes cannot move their status.
    maintenanceIssues: { name: "Maintenance issues", verbs: ["read", "write"] },
  },
});
