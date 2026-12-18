"use client";

import { useMemo, useState } from "react";
import { useSelector } from "react-redux";
import { useAppDispatch } from "@/lib/hooks/redux";
import { equipmentGraphSelect } from "@/app/equipment/graph/equipmentGraphSelect";
import { ReportDialog } from "@/app/maintenance/inbox/_components/ReportDialog";
import {
  availableLenses,
  lensBlurb,
  lensTitle,
  scopeName,
  type ReportData,
  type ReportLens,
  type ReportScope,
  type ReportTarget,
  type ReportWindow,
} from "@/app/maintenance/inbox/_lib/historyReports";
import { inboxWorkspaceActions } from "@/app/maintenance/inbox/inboxWorkspaceSlice";
import { inboxWorkspaceSelect } from "@/app/maintenance/inbox/inboxWorkspaceSelect";
import { revealEquipment, revealPart } from "@/app/maintenance/inbox/inboxWorkspaceThunks";
import { dateStrings } from "@/lib/primatives/dates/dateStrings";

/** Which scope the panel's current tab has selected, or null when nothing is. */
function useReportScope(): ReportScope | null {
  const tab = useSelector(inboxWorkspaceSelect.manageTab);
  const equipment = useSelector(inboxWorkspaceSelect.selectedEquipment);
  const equipmentClass = useSelector(inboxWorkspaceSelect.selectedClass);
  const part = useSelector(inboxWorkspaceSelect.selectedPart);

  if (tab === "equipment") return equipment ? { kind: "equipment", equipment } : null;
  if (tab === "classes") {
    return equipmentClass ? { kind: "class", classKey: equipmentClass.classKey, label: equipmentClass.label } : null;
  }
  return part ? { kind: "part", part } : null;
}

function targetOf(scope: ReportScope): ReportTarget {
  switch (scope.kind) {
    case "class":
      return { kind: "class", key: scope.classKey };
    case "equipment":
      return { kind: "equipment", key: scope.equipment.equipmentKey };
    case "part":
      return { kind: "part", key: scope.part.partKey };
  }
}

/**
 * The Reports mode: the selected row sets the scope, and each trigger asks one question of it. A
 * trigger opens its table in a centered dialog (the panel's corner is too small for tables). Clicking
 * a row in a report selects that record here, so the dialog reopens at the new scope; Back returns.
 * The window and the nested switch are kept while this mode is open.
 */
export function ReportsPane() {
  const dispatch = useAppDispatch();
  const scope = useReportScope();
  const equipment = useSelector(equipmentGraphSelect.equipment);
  const work = useSelector(equipmentGraphSelect.work);
  const issues = useSelector(equipmentGraphSelect.issues);
  const data = useMemo<ReportData>(() => ({ equipment, work, issues }), [equipment, work, issues]);

  const [openLens, setOpenLens] = useState<ReportLens | null>(null);
  const [reportWindow, setReportWindow] = useState<ReportWindow>("6m");
  const [nested, setNested] = useState(true);
  /** Where the dialog has been, so Back can return. */
  const [trail, setTrail] = useState<ReportTarget[]>([]);

  if (!scope) return <p className="text-sm text-muted-foreground">Select a row above to see its reports.</p>;

  const lenses = availableLenses(scope, data);
  // A drill-down can land on a scope that lacks the lens that was open: fall back to the first.
  const shownLens = openLens && lenses.includes(openLens) ? openLens : lenses[0];

  function select(target: ReportTarget) {
    if (target.kind === "equipment") {
      dispatch(inboxWorkspaceActions.setManageTab("equipment"));
      dispatch(inboxWorkspaceActions.selectEquipment(target.key));
      dispatch(revealEquipment(target.key));
    } else if (target.kind === "part") {
      dispatch(inboxWorkspaceActions.setManageTab("parts"));
      dispatch(inboxWorkspaceActions.selectPart(target.key));
      dispatch(revealPart(target.key));
    } else {
      dispatch(inboxWorkspaceActions.setManageTab("classes"));
      dispatch(inboxWorkspaceActions.selectClass(target.key));
    }
  }

  function drill(target: ReportTarget) {
    if (!scope) return;
    setTrail((before) => [...before, targetOf(scope)]);
    select(target);
  }

  function back() {
    const previous = trail[trail.length - 1];
    if (!previous) return;
    setTrail((before) => before.slice(0, -1));
    select(previous);
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm font-medium">Reports for {scopeName(scope)}</p>
      <div className="flex flex-col gap-2">
        {lenses.map((lens) => (
          <button
            key={lens}
            type="button"
            className="flex w-full flex-col items-start gap-0.5 rounded-md border border-border bg-card px-3 py-2 text-left hover:bg-muted/50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            onClick={() => {
              setTrail([]);
              setOpenLens(lens);
            }}
          >
            <span className="text-sm font-medium">{lensTitle(lens, scope)}</span>
            <span className="text-xs text-muted-foreground">{lensBlurb(lens)}</span>
          </button>
        ))}
      </div>
      <ReportDialog
        open={openLens !== null}
        scope={scope}
        data={data}
        lens={shownLens}
        reportWindow={reportWindow}
        nested={nested}
        today={dateStrings.today()}
        canGoBack={trail.length > 0}
        onOpenChange={(open) => {
          if (!open) {
            setOpenLens(null);
            setTrail([]);
          }
        }}
        onWindowChange={setReportWindow}
        onNestedChange={setNested}
        onDrill={drill}
        onBack={back}
      />
    </div>
  );
}
