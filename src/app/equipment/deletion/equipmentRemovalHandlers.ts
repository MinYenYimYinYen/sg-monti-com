import { z } from "zod";
import { AppError } from "@/lib/errors/AppError";
import connectToMongoDB from "@/lib/mongoose/connectToMongoDB";
import { describeBlockers } from "@/lib/relationalDelete/relationalDelete";
import type { CapabilityRequirement } from "@/permission/PermissionTypes";
import { returnSampleData } from "@/app/equipment/_sample/returnSampleData";
import { sampleDeleteRefusal } from "@/app/equipment/_sample/sampleStore";
import { assessEquipmentDeletion, executeEquipmentDeletion } from "@/app/equipment/deletion/equipmentDeletionRegistry";
import type { EquipmentDeletionEntity, EquipmentRemoveOps } from "@/app/equipment/deletion/equipmentDeletionTypes";
import type { HandlerMap } from "@/lib/api/types/rpcUtils";

const removeParamsSchema = z.object({ key: z.uuid() });

function parseKey(raw: unknown): string {
  const parsed = removeParamsSchema.safeParse(raw);
  if (!parsed.success) {
    throw new AppError({
      message: `Invalid request. ${z.prettifyError(parsed.error)}`,
      type: "VALIDATION_ERROR",
      statusCode: 400,
    });
  }
  return parsed.data.key;
}

/**
 * The `assessRemove` and `remove` handlers for one entity, gated by that resource's `delete`
 * capability. Spread into the module's handler map. The ops are the same for every entity, so they
 * live here once; the rules live in the registry.
 */
export function equipmentRemovalHandlers({
  entity,
  capability,
}: {
  entity: EquipmentDeletionEntity;
  capability: CapabilityRequirement;
}): HandlerMap<EquipmentRemoveOps> {
  return {
    assessRemove: {
      capability,
      handler: async (rawParams) => {
        const key = parseKey(rawParams);
        if (returnSampleData) throw sampleDeleteRefusal();
        await connectToMongoDB();
        return { success: true, payload: await assessEquipmentDeletion({ entity, keys: [key] }) };
      },
    },
    remove: {
      capability,
      handler: async (rawParams) => {
        const key = parseKey(rawParams);
        if (returnSampleData) throw sampleDeleteRefusal();
        await connectToMongoDB();
        const result = await executeEquipmentDeletion({ entity, keys: [key] });
        if (!result.ok) {
          throw new AppError({
            message: describeBlockers(result.assessment),
            type: "VALIDATION_ERROR",
            statusCode: 400,
          });
        }
        return { success: true, payload: { removed: result.removed } };
      },
    },
  };
}
