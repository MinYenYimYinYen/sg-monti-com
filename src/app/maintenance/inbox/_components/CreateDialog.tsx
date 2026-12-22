"use client";

import { useId, useRef, useState } from "react";
import { useSelector } from "react-redux";
import { X } from "lucide-react";
import { equipmentClassSelect } from "@/app/equipment/equipmentClass/equipmentClassSelect";
import { equipmentGraphSelect } from "@/app/equipment/graph/equipmentGraphSelect";
import { partPathLabel, partsForClass } from "@/app/maintenance/inbox/_lib/inboxLogic";
import {
  canCreateClass,
  chainProblem,
  creationText,
  findExistingEquipment,
  nextNumberText,
  parseEquipmentText,
  parsePartPath,
  partRowsProblem,
  resolvePartPath,
  type ChainItem,
  type PartRowDraft,
} from "@/app/maintenance/inbox/_lib/targetPickerLogic";
import type { Creators } from "@/app/maintenance/inbox/useCreateOnTheFly";
import { Button } from "@/style/components/button";
import { Combobox } from "@/style/components/combobox";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/style/components/dialog";
import { Input } from "@/style/components/input";
import { Label } from "@/style/components/label";
import { Tabs, TabsList, TabsTrigger } from "@/style/components/tabs";

/**
 * What the dialog is asked to make. A target is equipment or a class: the dialog reads the text
 * (`parseEquipmentText`) and Kevin can change every part of the reading. A part is in a class.
 */
export type CreateRequest =
  | { kind: "target"; text: string }
  | { kind: "part"; text: string; classKey: string };

/** What the dialog made, by the kind of record and its key. */
export type Created = { kind: "equipment" | "class" | "part"; key: string };

/** A class field value for a class that does not exist yet: the prefix plus its name. */
const NEW_PREFIX = "new:";

/**
 * Opens the create dialog and resolves with what was made, or null when Kevin cancelled. Pickers
 * `await` it and select the result. Render `dialog` once, next to the pickers.
 */
export function useCreateDialog(creators: Creators) {
  const [request, setRequest] = useState<CreateRequest | null>(null);
  const resolver = useRef<((created: Created | null) => void) | null>(null);

  function requestCreate(next: CreateRequest) {
    return new Promise<Created | null>((resolve) => {
      resolver.current = resolve;
      setRequest(next);
    });
  }

  function finish(created: Created | null) {
    resolver.current?.(created);
    resolver.current = null;
    setRequest(null);
  }

  const dialog = (
    <Dialog open={request !== null} onOpenChange={(open) => !open && finish(null)}>
      <DialogContent className="max-w-lg">
        {request && <CreateForm key={request.text + request.kind} request={request} creators={creators} onDone={finish} />}
      </DialogContent>
    </Dialog>
  );

  return { requestCreate, dialog };
}

/** `nested` means this row goes inside the row above; otherwise it goes in the optional parent. */
type Row = { id: string; classKey: string; newClassLabel: string; numberText: string; nested: boolean };

function toRow(item: ChainItem, nested = false): Row {
  return {
    id: crypto.randomUUID(),
    nested,
    classKey: item.classKey,
    newClassLabel: item.newClassLabel,
    numberText: Number.isFinite(item.number) ? String(item.number) : "",
  };
}

function toItem(row: Row): ChainItem {
  return {
    classKey: row.classKey,
    newClassLabel: row.newClassLabel,
    number: row.numberText.trim() === "" ? NaN : Number(row.numberText),
  };
}

type CreateFormProps = {
  request: CreateRequest;
  creators: Creators;
  onDone: (created: Created | null) => void;
  /** Starts as this kind and hides the Equipment | Class tabs (the manage panel's Add New mode). */
  fixedKind?: "equipment" | "class";
  /** Not inside a dialog: leaves out the dialog header. */
  inline?: boolean;
};

/**
 * The form inside the dialog. **Equipment** is a list of rows, each (class, number). **Add Row** adds
 * another at the same level (Truck 9 after Truck 8); **Add Child** adds one inside the last row
 * (Spray Rig 8 in Truck 8). Text read from the picker ("Truck 8 Spray Rig") starts as a chain: each
 * row after the first is nested in the one above. Rows that are not nested go in the optional
 * existing parent. A class that does not exist yet is made on Save, just before the equipment that
 * needs it. A row that already exists is reused, not made again. **Class** is one name. **Parts**
 * work the same way (Add Row, Add Child), read from "Wheels > Back Left > Tire": the names that do
 * not exist yet, each nested in the one above, the first in the deepest part that does exist. Save is
 * refused with a plain message for a duplicate. Enter saves, Esc cancels. What the dialog returns is the last
 * row, because the thing typed last is the thing the issue is about.
 */
export function CreateForm({ request, creators, onDone, fixedKind, inline = false }: CreateFormProps) {
  const uid = useId();
  const classes = useSelector(equipmentClassSelect.docs);
  const equipment = useSelector(equipmentGraphSelect.equipment);
  const parts = useSelector(equipmentGraphSelect.parts);

  const text = creationText(request.text);
  const parsed = request.kind === "part" || fixedKind ? null : parseEquipmentText(text, classes);
  const [kind, setKind] = useState<"equipment" | "class" | "part">(
    request.kind === "part" ? "part" : (fixedKind ?? parsed?.kind ?? "class"),
  );
  const [rows, setRows] = useState<Row[]>(() => {
    if (parsed?.kind === "equipment") return parsed.items.map((item, index) => toRow(item, index > 0));
    const name = text;
    const existing = classes.find((item) => item.label.trim().toLowerCase() === name.toLowerCase());
    return [
      toRow({ classKey: existing?.classKey ?? "", newClassLabel: existing ? "" : name, number: NaN }),
    ];
  });
  const [topParentKey, setTopParentKey] = useState("");
  const [name, setName] = useState(text);
  const partNames = request.kind === "part" ? parsePartPath(text) : [];
  const partPath =
    request.kind === "part"
      ? resolvePartPath({ names: partNames, classKey: request.classKey, parts })
      : { parentKey: undefined, toCreate: [] };
  const [partRows, setPartRows] = useState<PartRowDraft[]>(() =>
    (partPath.toCreate.length > 0 ? partPath.toCreate : partNames.length > 0 ? partNames.slice(-1) : [""]).map(
      (partName, index) => ({ id: crypto.randomUUID(), name: partName, nested: index > 0 }),
    ),
  );
  const [topPartKey, setTopPartKey] = useState(partPath.parentKey ?? "");
  const [isSaving, setIsSaving] = useState(false);
  // A row that was just added: when its number field mounts it takes focus, copied number selected.
  const rowToFocus = useRef("");

  const items = rows.map(toItem);
  const existingKeys = items.map((item) => findExistingEquipment(item, equipment));

  const classOptions = (() => {
    const pending = [...new Set(rows.map((row) => row.newClassLabel.trim()).filter(Boolean))];
    return [
      ...classes
        .filter((item) => !item.retired)
        .map((item) => ({ value: item.classKey, label: item.label }))
        .sort((a, b) => a.label.localeCompare(b.label)),
      ...pending.map((label) => ({ value: NEW_PREFIX + label, label: `${label} (new class)` })),
    ];
  })();
  const parentEquipmentOptions = equipment
    .filter((item) => !item.retired)
    .map((item) => ({ value: item.equipmentKey, label: item.x.label }))
    .sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true }));
  const partClassKey = request.kind === "part" ? request.classKey : "";
  const parentPartOptions = partsForClass(parts, partClassKey)
    .filter((part) => !part.retired)
    .map((part) => ({ value: part.partKey, label: partPathLabel(part) }));

  const rowLabel = (row: Row) => {
    const label = row.classKey
      ? (classes.find((item) => item.classKey === row.classKey)?.label ?? "")
      : row.newClassLabel.trim();
    return `${label} ${row.numberText}`.trim();
  };

  const problem = (() => {
    if (kind === "class") {
      if (name.trim() === "") return "Give the class a name.";
      return canCreateClass(name, classes) ? null : "A class with this name already exists.";
    }
    if (kind === "equipment") return chainProblem(items);
    return partRowsProblem({ rows: partRows, classKey: partClassKey, topPartKey, parts });
  })();

  /**
   * Makes the part rows in order. A nested row goes in the row above, any other in the part it was
   * told to go in (`inKey`) or the optional parent. Resolves the last key, or null after a failure.
   */
  async function savePartChain(): Promise<string | null> {
    let previousKey: string | undefined;
    let lastKey: string | null = null;
    for (let index = 0; index < partRows.length; index++) {
      const row = partRows[index];
      const parentKey = row.nested && index > 0 ? previousKey : (row.inKey ?? (topPartKey || undefined));
      const key = await creators.createPart({
        classKey: partClassKey,
        name: row.name.trim(),
        ...(parentKey ? { parentPartKey: parentKey } : {}),
      });
      if (!key) {
        // Drop what saved. If the next row was nested in the last one made, point it at that part, so a retry continues from here.
        const [next, ...rest] = partRows.slice(index);
        setPartRows([next.nested && index > 0 ? { ...next, nested: false, inKey: previousKey } : next, ...rest]);
        return null;
      }
      previousKey = key;
      lastKey = key;
    }
    return lastKey;
  }

  function updateRow(id: string, change: Partial<Row>) {
    setRows((current) => current.map((row) => (row.id === id ? { ...row, ...change } : row)));
  }

  function setRowClass(id: string, value: string) {
    if (value.startsWith(NEW_PREFIX)) updateRow(id, { classKey: "", newClassLabel: value.slice(NEW_PREFIX.length) });
    else updateRow(id, { classKey: value, newClassLabel: "" });
  }

  /** Makes what the rows need, in order. Resolves the last row's key, or null after a failure. */
  async function saveChain(): Promise<string | null> {
    const madeClasses = new Map<string, string>();
    let previousKey: string | undefined;
    let lastKey: string | null = null;
    const resolvedRows = [...rows];

    for (let index = 0; index < resolvedRows.length; index++) {
      const row = resolvedRows[index];
      // A nested row goes in the row above; any other in the optional parent.
      const parentKey = row.nested && index > 0 ? previousKey : topParentKey || undefined;
      let classKey = row.classKey;
      if (!classKey) {
        const label = row.newClassLabel.trim();
        const made = madeClasses.get(label.toLowerCase()) ?? (await creators.createClass(label));
        if (!made) return null;
        madeClasses.set(label.toLowerCase(), made);
        classKey = made;
        // The class exists now: keep it, so a retry after a later failure does not make it again.
        resolvedRows[index] = { ...row, classKey: made, newClassLabel: "" };
        setRows([...resolvedRows]);
      }
      const equipmentId = Number(row.numberText);
      const existing = findExistingEquipment({ classKey, newClassLabel: "", number: equipmentId }, equipment);
      const key = existing || (await creators.createEquipment({ classKey, equipmentId, ...(parentKey ? { parentEquipmentKey: parentKey } : {}) }));
      if (!key) return null;
      previousKey = key;
      lastKey = key;
    }
    return lastKey;
  }

  /** Adds a row. A sibling copies the class and counts up the number; a child is nested and keeps the number. */
  function addRow(nested: boolean) {
    const last = rows.at(-1);
    const next: Row = {
      id: crypto.randomUUID(),
      nested,
      classKey: nested ? "" : (last?.classKey ?? ""),
      newClassLabel: nested ? "" : (last?.newClassLabel ?? ""),
      numberText: nested ? (last?.numberText ?? "") : nextNumberText(last?.numberText ?? ""),
    };
    rowToFocus.current = next.id;
    setRows((current) => [...current, next]);
  }

  function addPartRow(nested: boolean) {
    setPartRows((current) => [...current, { id: crypto.randomUUID(), name: "", nested }]);
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (problem || isSaving) return;
    setIsSaving(true);
    let key: string | null;
    if (kind === "class") key = await creators.createClass(name);
    else if (kind === "equipment") key = await saveChain();
    else key = await savePartChain();
    setIsSaving(false);
    // A failed save keeps the dialog open (the error is already shown) so Kevin can retry or cancel.
    if (key) onDone({ kind, key });
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3">
      {!inline && (
        <DialogHeader>
          <DialogTitle>{kind === "part" ? "Add parts" : "Add"}</DialogTitle>
        </DialogHeader>
      )}

      {request.kind === "target" && !fixedKind && (
        <Tabs value={kind} onValueChange={(next) => setKind(next as "equipment" | "class")} className="flex-none">
          <TabsList>
            <TabsTrigger value="equipment">Equipment</TabsTrigger>
            <TabsTrigger value="class">Class</TabsTrigger>
          </TabsList>
        </Tabs>
      )}

      {kind === "equipment" && (
        <div className="flex flex-col gap-2">
          <div className="grid grid-cols-[1fr_5rem_2rem] gap-2 text-xs text-muted-foreground">
            <span>Class</span>
            <span>Number</span>
            <span />
          </div>
          {rows.map((row, index) => (
            <div
              key={row.id}
              className="flex flex-col gap-1"
              style={row.nested && index > 0 ? { paddingLeft: "1.25rem" } : undefined}
            >
              <div className="grid grid-cols-[1fr_5rem_2rem] items-center gap-2">
                <Combobox
                  options={classOptions}
                  value={row.classKey || (row.newClassLabel ? NEW_PREFIX + row.newClassLabel : "")}
                  onChange={(value) => setRowClass(row.id, value)}
                  placeholder="Class, or type a new one"
                  onCreate={async (label) => NEW_PREFIX + label.trim()}
                />
                <Input
                  ref={(element) => {
                    if (element && rowToFocus.current === row.id) {
                      rowToFocus.current = "";
                      element.focus();
                      element.select();
                    }
                  }}
                  type="number"
                  min={1}
                  step={1}
                  autoFocus={index === rows.length - 1 && !row.numberText}
                  value={row.numberText}
                  onChange={(event) => updateRow(row.id, { numberText: event.target.value })}
                />
                {rows.length > 1 ? (
                  <button
                    type="button"
                    aria-label="Remove row"
                    onClick={() => setRows((current) => current.filter((item) => item.id !== row.id))}
                    className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                  >
                    <X className="size-4" />
                  </button>
                ) : (
                  <span />
                )}
              </div>
              <p className="pl-1 text-xs text-muted-foreground">
                {existingKeys[index]
                  ? "Already exists, will be used"
                  : row.nested && index > 0
                    ? `New, in ${rowLabel(rows[index - 1])}`
                    : topParentKey
                      ? `New, in ${parentEquipmentOptions.find((option) => option.value === topParentKey)?.label ?? ""}`
                      : "New"}
              </p>
            </div>
          ))}
          <div className="flex flex-col gap-1">
            <div className="flex gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => addRow(false)}>
                Add Row
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={() => addRow(true)}>
                Add Child
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              Add Row: another at the same level. Add Child: carried by the row above it.
            </p>
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor={`${uid}-top-parent`}>Rows that are not nested are in (optional)</Label>
            <Combobox
              id={`${uid}-top-parent`}
              options={parentEquipmentOptions}
              value={topParentKey}
              onChange={setTopParentKey}
              placeholder="Not in other equipment"
              allowClear
            />
          </div>
        </div>
      )}

      {kind === "class" && (
        <div className="flex flex-col gap-1">
          <Label htmlFor={`${uid}-name`}>Class name</Label>
          <Input id={`${uid}-name`} autoFocus value={name} onChange={(event) => setName(event.target.value)} />
        </div>
      )}
      {kind === "part" && (
        <div className="flex flex-col gap-2">
          <div className="flex flex-col gap-1">
            <Label htmlFor={`${uid}-top-part`}>Parts that are not nested are in (optional)</Label>
            <Combobox
              id={`${uid}-top-part`}
              options={parentPartOptions}
              value={topPartKey}
              onChange={setTopPartKey}
              placeholder="A top-level part"
              allowClear
            />
          </div>
          <div className="text-xs text-muted-foreground">
            Parts to add. Add Row: another at the same level. Add Child: inside the part above it.
          </div>
          {partRows.map((row, index) => (
            <div
              key={row.id}
              className="grid grid-cols-[1fr_2rem] items-center gap-2"
              style={row.nested && index > 0 ? { paddingLeft: "1.25rem" } : undefined}
            >
              <Input
                aria-label={`Part ${index + 1}`}
                autoFocus={index === partRows.length - 1}
                value={row.name}
                onChange={(event) =>
                  setPartRows((current) => current.map((item) => (item.id === row.id ? { ...item, name: event.target.value } : item)))
                }
              />
              {partRows.length > 1 ? (
                <button
                  type="button"
                  aria-label="Remove part"
                  onClick={() => setPartRows((current) => current.filter((item) => item.id !== row.id))}
                  className="rounded-md p-1 text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                >
                  <X className="size-4" />
                </button>
              ) : (
                <span />
              )}
            </div>
          ))}
          <div className="flex gap-2">
            <Button type="button" variant="outline" size="sm" onClick={() => addPartRow(false)}>
              Add Row
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={() => addPartRow(true)}>
              Add Child
            </Button>
          </div>
        </div>
      )}

      {problem && <p className="text-sm text-muted-foreground">{problem}</p>}

      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={() => onDone(null)}>
          Cancel
        </Button>
        <Button type="submit" disabled={problem !== null || isSaving}>
          Save
        </Button>
      </div>
    </form>
  );
}
