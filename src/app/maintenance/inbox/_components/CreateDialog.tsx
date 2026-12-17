"use client";

import { useRef, useState } from "react";
import { useSelector } from "react-redux";
import { X } from "lucide-react";
import { equipmentClassSelect } from "@/app/equipment/equipmentClass/equipmentClassSelect";
import { equipmentGraphSelect } from "@/app/equipment/graph/equipmentGraphSelect";
import { partPathLabel, partsForClass } from "@/app/maintenance/inbox/_lib/inboxLogic";
import {
  canCreateClass,
  canCreatePart,
  chainProblem,
  findExistingEquipment,
  parseEquipmentText,
  parsePartPath,
  resolvePartPath,
  type ChainItem,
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

type Row = { id: string; classKey: string; newClassLabel: string; numberText: string };

function toRow(item: ChainItem): Row {
  return {
    id: crypto.randomUUID(),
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
};

/**
 * The form inside the dialog. **Equipment** is a chain of rows, each (class, number) and each in the
 * one above, read from the text: "Truck 8 Spray Rig" is Truck 8 and Spray Rig 8 in it. A class that
 * does not exist yet is made on Save, just before the equipment that needs it. A row that already
 * exists is reused, not made again. The first row may also belong to existing equipment. **Class** is
 * one name. **Parts** are a chain of names read from "Wheels > Back Left > Tire": the ones that do
 * not exist yet, each in the one above, the first in the deepest part that does exist. Save is
 * refused with a plain message for a duplicate. Enter saves, Esc cancels. What the dialog returns is the last
 * row, because the thing typed last is the thing the issue is about.
 */
function CreateForm({ request, creators, onDone }: CreateFormProps) {
  const classes = useSelector(equipmentClassSelect.docs);
  const equipment = useSelector(equipmentGraphSelect.equipment);
  const parts = useSelector(equipmentGraphSelect.parts);

  const parsed = request.kind === "part" ? null : parseEquipmentText(request.text, classes);
  const [kind, setKind] = useState<"equipment" | "class" | "part">(
    request.kind === "part" ? "part" : (parsed?.kind ?? "class"),
  );
  const [rows, setRows] = useState<Row[]>(() => {
    if (parsed?.kind === "equipment") return parsed.items.map(toRow);
    const name = request.text.trim();
    const existing = classes.find((item) => item.label.trim().toLowerCase() === name.toLowerCase());
    return [
      toRow({ classKey: existing?.classKey ?? "", newClassLabel: existing ? "" : name, number: NaN }),
    ];
  });
  const [topParentKey, setTopParentKey] = useState("");
  const [name, setName] = useState(request.text.trim());
  const partNames = request.kind === "part" ? parsePartPath(request.text) : [];
  const partPath =
    request.kind === "part"
      ? resolvePartPath({ names: partNames, classKey: request.classKey, parts })
      : { parentKey: undefined, toCreate: [] };
  const [partRows, setPartRows] = useState<{ id: string; name: string }[]>(() =>
    (partPath.toCreate.length > 0 ? partPath.toCreate : partNames.length > 0 ? partNames.slice(-1) : [""]).map((partName) => ({
      id: crypto.randomUUID(),
      name: partName,
    })),
  );
  const [topPartKey, setTopPartKey] = useState(partPath.parentKey ?? "");
  const [isSaving, setIsSaving] = useState(false);

  const items = rows.map(toItem);
  const existingKeys = items.map((item) => findExistingEquipment(item, equipment));

  const classOptions = (() => {
    const pending = [...new Set(rows.map((row) => row.newClassLabel.trim()).filter(Boolean))];
    return [
      ...classes.map((item) => ({ value: item.classKey, label: item.label })).sort((a, b) => a.label.localeCompare(b.label)),
      ...pending.map((label) => ({ value: NEW_PREFIX + label, label: `${label} (new class)` })),
    ];
  })();
  const parentEquipmentOptions = equipment
    .filter((item) => !item.retired)
    .map((item) => ({ value: item.equipmentKey, label: item.x.label }))
    .sort((a, b) => a.label.localeCompare(b.label, undefined, { numeric: true }));
  const partClassKey = request.kind === "part" ? request.classKey : "";
  const parentPartOptions = partsForClass(parts, partClassKey).map((part) => ({
    value: part.partKey,
    label: partPathLabel(part),
  }));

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
    if (partRows.length === 0 || partRows.some((row) => row.name.trim() === "")) return "Give every part a name.";
    if (partRows.some((row) => row.name.includes(">"))) return "A part name cannot contain >.";
    return canCreatePart({ classKey: partClassKey, name: partRows[0].name, parentPartKey: topPartKey || undefined }, parts)
      ? null
      : "A part with this name already exists there.";
  })();

  /** Makes the part rows in order, each in the one before. Resolves the last key, or null after a failure. */
  async function savePartChain(): Promise<string | null> {
    let parentKey: string | undefined = topPartKey || undefined;
    let lastKey: string | null = null;
    for (let index = 0; index < partRows.length; index++) {
      const key = await creators.createPart({
        classKey: partClassKey,
        name: partRows[index].name.trim(),
        ...(parentKey ? { parentPartKey: parentKey } : {}),
      });
      if (!key) {
        // Keep what saved out of the list and make it the parent, so a retry continues from here.
        setPartRows(partRows.slice(index));
        setTopPartKey(parentKey ?? "");
        return null;
      }
      parentKey = key;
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
    let parentKey: string | undefined = topParentKey || undefined;
    let lastKey: string | null = null;
    const resolvedRows = [...rows];

    for (let index = 0; index < resolvedRows.length; index++) {
      const row = resolvedRows[index];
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
      parentKey = key;
      lastKey = key;
    }
    return lastKey;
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
      <DialogHeader>
        <DialogTitle>{kind === "part" ? "Add parts" : "Add"}</DialogTitle>
      </DialogHeader>

      {request.kind === "target" && (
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
            <div key={row.id} className="flex flex-col gap-1">
              <div className="grid grid-cols-[1fr_5rem_2rem] items-center gap-2">
                <Combobox
                  options={classOptions}
                  value={row.classKey || (row.newClassLabel ? NEW_PREFIX + row.newClassLabel : "")}
                  onChange={(value) => setRowClass(row.id, value)}
                  placeholder="Class, or type a new one"
                  onCreate={async (label) => NEW_PREFIX + label.trim()}
                />
                <Input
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
                  : index === 0
                    ? "New"
                    : `New, in ${rowLabel(rows[index - 1])}`}
              </p>
            </div>
          ))}
          <div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() =>
                setRows((current) => [
                  ...current,
                  { ...toRow({ classKey: "", newClassLabel: "", number: NaN }), numberText: current.at(-1)?.numberText ?? "" },
                ])
              }
            >
              Add row
            </Button>
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor="create-top-parent">{rows[0] ? rowLabel(rows[0]) || "First row" : "First row"} is in (optional)</Label>
            <Combobox
              id="create-top-parent"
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
          <Label htmlFor="create-name">Class name</Label>
          <Input id="create-name" autoFocus value={name} onChange={(event) => setName(event.target.value)} />
        </div>
      )}
      {kind === "part" && (
        <div className="flex flex-col gap-2">
          <div className="flex flex-col gap-1">
            <Label htmlFor="create-top-part">First part is in (optional)</Label>
            <Combobox
              id="create-top-part"
              options={parentPartOptions}
              value={topPartKey}
              onChange={setTopPartKey}
              placeholder="A top-level part"
              allowClear
            />
          </div>
          <div className="text-xs text-muted-foreground">Parts to add, each in the one above</div>
          {partRows.map((row, index) => (
            <div key={row.id} className="grid grid-cols-[1fr_2rem] items-center gap-2">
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
          <div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setPartRows((current) => [...current, { id: crypto.randomUUID(), name: "" }])}
            >
              Add row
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
