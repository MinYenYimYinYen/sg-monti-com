import type { ReactNode } from "react";
import { Label } from "@/style/components/label";
import { Switch } from "@/style/components/switch";

/** A labelled row of the detail editor. */
export function DetailField({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <Label htmlFor={id}>{label}</Label>
      {children}
    </div>
  );
}

/** The retire switch shared by the three editors. Retired records stay stored but leave the pickers. */
export function RetiredField({
  id,
  checked,
  onChange,
  disabled,
}: {
  id: string;
  checked: boolean;
  onChange: (next: boolean) => void;
  disabled: boolean;
}) {
  return (
    <div className="flex items-center gap-2">
      <Switch id={id} checked={checked} onCheckedChange={onChange} disabled={disabled} />
      <Label htmlFor={id}>Retired (hidden from the pickers)</Label>
    </div>
  );
}

/** The reason Save is off, or nothing. */
export function DetailProblem({ problem }: { problem: string | null }) {
  return problem ? <p className="text-xs text-destructive">{problem}</p> : null;
}
