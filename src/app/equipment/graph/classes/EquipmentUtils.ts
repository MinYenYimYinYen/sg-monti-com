import type { Equipment, PartNode, PartWorkEntry } from "@/app/equipment/graph/graphTypes";
import { buildPartTree, equipmentLabel, workSince } from "@/app/equipment/graph/_lib/workTree";

export class EquipmentUtils {
  constructor(private readonly equipment: Omit<Equipment, "x">) {}

  /** "Truck 8". Empty class label (a class that is not loaded) leaves just the shop number. */
  get label(): string {
    return equipmentLabel({ classLabel: this.equipment.class.label, equipmentId: this.equipment.equipmentId });
  }

  /** "Truck 8 > Spray Rig 8": what carries it, then it. Just the label for top-level equipment. */
  get pathLabel(): string {
    const parent = this.equipment.parent;
    return parent ? `${parent.x.pathLabel} > ${this.label}` : this.label;
  }

  workSince(date: string): PartWorkEntry[] {
    return workSince({ work: this.equipment.work, date });
  }

  /** The parts worked on this equipment plus their ancestors, nested. Built on demand. */
  get partTree(): PartNode[] {
    return buildPartTree({ work: this.equipment.work });
  }
}
