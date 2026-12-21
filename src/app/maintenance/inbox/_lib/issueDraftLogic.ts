import { PART_WORK_TYPES } from "@/app/equipment/maintenanceIssue/maintenanceIssueConst";
import { isSameIssueContent, workFieldProblem } from "@/app/equipment/maintenanceIssue/maintenanceIssueLogic";
import type {
  MaintenanceIssueDoc,
  PartWork,
  PartWorkType,
  SaveMaintenanceIssueParams,
} from "@/app/equipment/maintenanceIssue/MaintenanceIssueTypes";
import type { TargetValue } from "@/app/maintenance/inbox/_lib/targetPickerLogic";
import { dateStrings } from "@/lib/primatives/dates/dateStrings";

/**
 * One work line as typed. Everything is text or empty so a half-filled line can sit in the draft
 * (`price` is the text in the box). `lineId` only keys the row on screen and is never stored.
 */
export type WorkLineDraft = {
  lineId: string;
  partKey: string;
  equipmentKey: string;
  workType: PartWorkType | "";
  vendor: string;
  price: string;
  performedOn: string;
  partWorkComment: string;
};

/** An issue as Kevin is editing it. Nothing here is stored until Save. */
export type IssueDraft = {
  issueId: string;
  requestId: string;
  target: TargetValue | null;
  issueComment: string;
  partWork: WorkLineDraft[];
};

type StoredIssue = Pick<
  MaintenanceIssueDoc,
  "issueId" | "requestId" | "equipmentKey" | "classKey" | "issueComment" | "partWork"
>;

export function newIssueDraft({ issueId, requestId }: { issueId: string; requestId: string }): IssueDraft {
  return { issueId, requestId, target: null, issueComment: "", partWork: [] };
}

function lineFromWork(work: PartWork, lineId: string): WorkLineDraft {
  return {
    lineId,
    partKey: work.partKey,
    equipmentKey: work.equipmentKey ?? "",
    workType: work.workType ?? "",
    vendor: work.vendor ?? "",
    price: work.price === undefined ? "" : String(work.price),
    performedOn: work.performedOn,
    partWorkComment: work.partWorkComment ?? "",
  };
}

/** The draft that matches the stored issue exactly: what a clean form shows. */
export function draftFromIssue(issue: StoredIssue): IssueDraft {
  return {
    issueId: issue.issueId,
    requestId: issue.requestId,
    target: issue.equipmentKey
      ? { kind: "equipment", key: issue.equipmentKey }
      : issue.classKey
        ? { kind: "class", key: issue.classKey }
        : null,
    issueComment: issue.issueComment,
    partWork: issue.partWork.map((work, index) => lineFromWork(work, `${issue.issueId}:${index}`)),
  };
}

/**
 * A fresh line, filled in with what is already known: the issue's equipment and today. The part and
 * the work type are left for Kevin to choose.
 */
export function newWorkLine({
  draft,
  lineId,
  today = dateStrings.today(),
}: {
  draft: IssueDraft;
  lineId: string;
  today?: string;
}): WorkLineDraft {
  return {
    lineId,
    partKey: "",
    equipmentKey: draft.target?.kind === "equipment" ? draft.target.key : "",
    workType: "",
    vendor: "",
    price: "",
    performedOn: today,
    partWorkComment: "",
  };
}

/**
 * Points the draft at a new target. A work line that was on the old equipment, or on none, follows to
 * the new equipment. A line on some other (nested) equipment is left alone; a part from the old class
 * stays and shows the different-class note.
 */
export function retargetDraft(draft: IssueDraft, next: TargetValue | null): IssueDraft {
  const oldEquipment = draft.target?.kind === "equipment" ? draft.target.key : "";
  const newEquipment = next?.kind === "equipment" ? next.key : "";
  return {
    ...draft,
    target: next,
    partWork: draft.partWork.map((line) =>
      line.equipmentKey === oldEquipment ? { ...line, equipmentKey: newEquipment } : line,
    ),
  };
}

function parsePrice(text: string): number | undefined {
  const trimmed = text.trim();
  return trimmed === "" ? undefined : Number(trimmed);
}

/** A line's vendor and price as a save would send them: only what its work type takes, and only if filled in. */
function relevantVendorAndPrice(line: WorkLineDraft): { vendor?: string; price?: number } {
  if (!line.workType) return {};
  const { vendor: vendorUse, price: priceUse } = PART_WORK_TYPES[line.workType];
  const vendor = line.vendor.trim();
  const price = parsePrice(line.price);
  return {
    ...(vendorUse !== "none" && vendor ? { vendor } : {}),
    ...(priceUse !== "none" && price !== undefined ? { price } : {}),
  };
}

/**
 * Switches a line's work type, or clears it with "" (no type chosen yet). The vendor and price are
 * cleared when the new type does not take them.
 */
export function changeWorkType(line: WorkLineDraft, workType: PartWorkType | ""): WorkLineDraft {
  if (!workType) return { ...line, workType: "", vendor: "", price: "" };
  const { vendor, price } = PART_WORK_TYPES[workType];
  return {
    ...line,
    workType,
    vendor: vendor === "none" ? "" : line.vendor,
    price: price === "none" ? "" : line.price,
  };
}

/**
 * The draft in the shape of a save. Lenient about half-filled lines so a draft can be compared with
 * the stored issue while it is still incomplete; send it only after `issueDraftProblem` is null.
 */
export function draftToSaveParams(draft: IssueDraft): SaveMaintenanceIssueParams {
  const { target } = draft;
  return {
    issueId: draft.issueId,
    requestId: draft.requestId,
    ...(target?.kind === "equipment" ? { equipmentKey: target.key } : {}),
    ...(target?.kind === "class" ? { classKey: target.key } : {}),
    issueComment: draft.issueComment.trim(),
    partWork: draft.partWork.map((line) => {
      const partWorkComment = line.partWorkComment.trim();
      return {
        partKey: line.partKey,
        ...(line.equipmentKey ? { equipmentKey: line.equipmentKey } : {}),
        ...(line.workType ? { workType: line.workType } : {}),
        ...relevantVendorAndPrice(line),
        performedOn: line.performedOn,
        ...(partWorkComment ? { partWorkComment } : {}),
      };
    }),
  };
}

/** True when saving the draft would change the stored issue. A draft with no stored issue is always new. */
export function isDraftDirty(draft: IssueDraft, issue: StoredIssue | undefined): boolean {
  if (!issue) return true;
  return !isSameIssueContent({ stored: issue, incoming: draftToSaveParams(draft) });
}

/** Why the draft cannot be saved yet, in words for Kevin, or null when it can. */
export function issueDraftProblem(draft: IssueDraft): string | null {
  if (!draft.target) return "Choose the equipment or class this issue is about.";
  for (const [index, line] of draft.partWork.entries()) {
    const label = `Work line ${index + 1}`;
    if (!line.partKey) return `${label} needs a part.`;
    if (!dateStrings.isDateString(line.performedOn)) return `${label} needs a date.`;
    const price = parsePrice(line.price);
    if (price !== undefined && !(Number.isFinite(price) && price >= 0)) {
      return `${label}: the price must be a number, 0 or more.`;
    }
    const { vendor, price: relevantPrice } = relevantVendorAndPrice(line);
    const fieldProblem = workFieldProblem({
      workType: line.workType || undefined,
      hasVendor: vendor !== undefined,
      hasPrice: relevantPrice !== undefined,
    });
    if (fieldProblem) return `${label}: ${fieldProblem}`;
  }
  return null;
}

/**
 * Why Close issue is blocked, one plain sentence each (empty when it can close). Read from the draft, so
 * choosing a type on a line removes its reason before saving. `partLabel` names a part for Kevin.
 */
export function closeBlockers({
  draft,
  isDirty,
  partLabel,
}: {
  draft: IssueDraft;
  isDirty: boolean;
  partLabel: (partKey: string) => string;
}): string[] {
  const blockers: string[] = [];
  if (isDirty) blockers.push("Save or discard your changes first.");
  for (const [index, line] of draft.partWork.entries()) {
    if (line.workType) continue;
    blockers.push(
      line.partKey ? `Choose what was done for ${partLabel(line.partKey)}.` : `Work line ${index + 1} needs a part.`,
    );
  }
  return blockers;
}
