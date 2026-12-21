"use client";

import { useMemo } from "react";
import { ArrowLeft } from "lucide-react";
import {
  costText,
  formatMoney,
  hasNestedChoice,
  lensTitle,
  nestedLabel,
  REPORT_WINDOWS,
  reportByEquipment,
  reportByPart,
  reportByVendor,
  reportByWorkType,
  reportOverTime,
  reportRawLines,
  reportRepeats,
  scopeName,
  scopedHistory,
  windowStart,
  type RawLine,
  type RepeatReport,
  type ReportData,
  type ReportLens,
  type ReportScope,
  type ReportTarget,
  type ReportWindow,
  type StatReport,
  type Stats,
} from "@/app/maintenance/inbox/_lib/historyReports";
import { Button } from "@/style/components/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/style/components/dialog";
import { Label } from "@/style/components/label";
import { Switch } from "@/style/components/switch";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/style/components/table";

type ReportDialogProps = {
  open: boolean;
  scope: ReportScope;
  data: ReportData;
  lens: ReportLens;
  reportWindow: ReportWindow;
  nested: boolean;
  today: string;
  canGoBack: boolean;
  onOpenChange: (open: boolean) => void;
  onWindowChange: (next: ReportWindow) => void;
  onNestedChange: (next: boolean) => void;
  onDrill: (target: ReportTarget) => void;
  onBack: () => void;
};

type Built =
  | { kind: "stats"; firstColumn: string; report: StatReport }
  | { kind: "repeats"; report: RepeatReport }
  | { kind: "lines"; lines: RawLine[] };

/**
 * One report in a centered dialog: the question as its title, a window and (when the scope carries
 * something) a nested switch, then the table. A row's name leads to that record, which reopens the
 * report at the new scope (`ReportsPane`).
 */
export function ReportDialog({
  open,
  scope,
  data,
  lens,
  reportWindow,
  nested,
  today,
  canGoBack,
  onOpenChange,
  onWindowChange,
  onNestedChange,
  onDrill,
  onBack,
}: ReportDialogProps) {
  const start = windowStart(reportWindow, today);
  const nestedChoice = hasNestedChoice(scope, data);
  // With nothing nested to include, the switch is off the screen and must not change the numbers.
  const includeNested = nestedChoice && nested;

  const built = useMemo<Built>(() => {
    const history = scopedHistory({ scope, data, nested: includeNested, start });
    switch (lens) {
      case "overTime":
        return { kind: "stats", firstColumn: "Month", report: reportOverTime({ history, start, today }) };
      case "byEquipment":
        return {
          kind: "stats",
          firstColumn: "Unit",
          report: reportByEquipment({ scope, history, data, nested: includeNested }),
        };
      case "byPart":
        return { kind: "stats", firstColumn: "Part", report: reportByPart({ scope, history }) };
      case "byWorkType":
        return { kind: "stats", firstColumn: "Work", report: reportByWorkType({ history }) };
      case "byVendor":
        return { kind: "stats", firstColumn: "Vendor", report: reportByVendor({ history }) };
      case "repeats":
        return { kind: "repeats", report: reportRepeats({ history, today }) };
      case "rawLines":
        return { kind: "lines", lines: reportRawLines({ history }) };
    }
  }, [scope, data, lens, includeNested, start, today]);

  const windowLabel = REPORT_WINDOWS.find((item) => item.value === reportWindow)?.label ?? "";

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[85vh] max-w-5xl flex-col">
        <div className="flex flex-col gap-1 pr-6">
          <DialogTitle>{lensTitle(lens, scope)}</DialogTitle>
          <DialogDescription>
            {scopeName(scope)} · {windowLabel}
            {includeNested ? ` · ${nestedLabel(scope).toLowerCase()}` : ""}
          </DialogDescription>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          {canGoBack && (
            <Button type="button" size="sm" variant="outline" onClick={onBack}>
              <ArrowLeft className="size-4" /> Back
            </Button>
          )}
          <div className="flex gap-1" role="group" aria-label="Window">
            {REPORT_WINDOWS.map((item) => (
              <Button
                key={item.value}
                type="button"
                size="sm"
                variant="primary"
                intensity={item.value === reportWindow ? "solid" : "ghost"}
                aria-pressed={item.value === reportWindow}
                onClick={() => onWindowChange(item.value)}
              >
                {item.label}
              </Button>
            ))}
          </div>
          {nestedChoice && (
            <div className="flex items-center gap-2">
              <Switch id="report-nested" checked={nested} onCheckedChange={onNestedChange} />
              <Label htmlFor="report-nested" className="text-sm">
                {nestedLabel(scope)}
              </Label>
            </div>
          )}
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto">
          {built.kind === "stats" ? (
            <StatTable firstColumn={built.firstColumn} report={built.report} onDrill={onDrill} />
          ) : built.kind === "repeats" ? (
            <RepeatTable report={built.report} onDrill={onDrill} />
          ) : (
            <RawTable lines={built.lines} onDrill={onDrill} />
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function Empty() {
  return (
    <p className="py-6 text-center text-sm text-muted-foreground">
      Nothing recorded in this window. Try a longer one.
    </p>
  );
}

/** A name that leads somewhere when it has a target, plain text when it does not. */
function Name({ label, target, onDrill }: { label: string; target: ReportTarget | null; onDrill: (target: ReportTarget) => void }) {
  if (!target) return <span>{label}</span>;
  return (
    <button type="button" className="text-left underline-offset-2 hover:underline" onClick={() => onDrill(target)}>
      {label}
    </button>
  );
}

function CostCell({ stats }: { stats: Stats }) {
  const { total, missing } = costText(stats);
  return (
    <span className="inline-flex items-baseline justify-end gap-1">
      {missing && <span className="text-xs text-amber-600 dark:text-amber-500">{missing}</span>}
      <span>{total || "-"}</span>
    </span>
  );
}

function Count({ value }: { value: number }) {
  return <span className={value === 0 ? "text-muted-foreground" : undefined}>{value}</span>;
}

function StatTable({
  firstColumn,
  report,
  onDrill,
}: {
  firstColumn: string;
  report: StatReport;
  onDrill: (target: ReportTarget) => void;
}) {
  if (report.rows.length === 0) return <Empty />;
  const busiest = Math.max(1, ...report.rows.map((row) => row.stats.lines));

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>{firstColumn}</TableHead>
          <TableHead className="w-20 text-right">Issues</TableHead>
          <TableHead className="w-48">Work lines</TableHead>
          <TableHead className="w-24 text-right">Replaced</TableHead>
          <TableHead className="w-48 text-right">Cost</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {report.rows.map((row) => (
          <TableRow key={row.key}>
            <TableCell>
              <span style={{ paddingLeft: row.depth * 16 }}>
                <Name label={row.label} target={row.target} onDrill={onDrill} />
              </span>
            </TableCell>
            <TableCell className="text-right">
              <Count value={row.stats.issues} />
            </TableCell>
            <TableCell noTruncate>
              <div className="flex items-center gap-2">
                <span className="w-6 text-right">
                  <Count value={row.stats.lines} />
                </span>
                <span
                  className="h-2 rounded-sm bg-primary/60"
                  style={{ width: `${(row.stats.lines / busiest) * 100}%`, maxWidth: "7rem" }}
                />
              </div>
            </TableCell>
            <TableCell className="text-right">
              <Count value={row.stats.replaced} />
            </TableCell>
            <TableCell noTruncate className="text-right">
              <CostCell stats={row.stats} />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
      <TableFooter>
        <TableRow>
          <TableCell>Total</TableCell>
          <TableCell className="text-right">{report.totals.issues}</TableCell>
          <TableCell>{report.totals.lines}</TableCell>
          <TableCell className="text-right">{report.totals.replaced}</TableCell>
          <TableCell noTruncate className="text-right">
            <CostCell stats={report.totals} />
          </TableCell>
        </TableRow>
      </TableFooter>
    </Table>
  );
}

const days = (value: number) => String(Math.round(value));

function RepeatTable({ report, onDrill }: { report: RepeatReport; onDrill: (target: ReportTarget) => void }) {
  if (report.rows.length === 0) {
    return (
      <p className="py-6 text-center text-sm text-muted-foreground">
        No part has been fixed or replaced twice on the same unit in this window. Try a longer one.
      </p>
    );
  }
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Unit: part</TableHead>
          <TableHead className="w-20 text-right">Lines</TableHead>
          <TableHead className="w-28 text-right">Shortest</TableHead>
          <TableHead className="w-28 text-right">Average</TableHead>
          <TableHead className="w-28 text-right">Longest</TableHead>
          <TableHead className="w-32 text-right">Days since last</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {report.rows.map((row) => (
          <TableRow key={row.key}>
            <TableCell>
              <Name label={row.label} target={row.target} onDrill={onDrill} />
            </TableCell>
            <TableCell className="text-right">{row.lines}</TableCell>
            <TableCell className="text-right">{days(row.shortest)}</TableCell>
            <TableCell className="text-right">{days(row.average)}</TableCell>
            <TableCell className="text-right">{days(row.longest)}</TableCell>
            <TableCell className="text-right">{row.sinceLast}</TableCell>
          </TableRow>
        ))}
      </TableBody>
      {report.totals && (
        <TableFooter>
          <TableRow>
            <TableCell>All of these (every gap pooled)</TableCell>
            <TableCell className="text-right">{report.totals.lines}</TableCell>
            <TableCell className="text-right">{days(report.totals.shortest)}</TableCell>
            <TableCell className="text-right">{days(report.totals.average)}</TableCell>
            <TableCell className="text-right">{days(report.totals.longest)}</TableCell>
            <TableCell />
          </TableRow>
        </TableFooter>
      )}
    </Table>
  );
}

function RawTable({ lines, onDrill }: { lines: RawLine[]; onDrill: (target: ReportTarget) => void }) {
  if (lines.length === 0) return <Empty />;
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="w-28">Date</TableHead>
          <TableHead className="w-36">Unit</TableHead>
          <TableHead className="w-44">Part</TableHead>
          <TableHead className="w-32">Work</TableHead>
          <TableHead className="w-32">Vendor</TableHead>
          <TableHead className="w-24 text-right">Price</TableHead>
          <TableHead>Part notes</TableHead>
          <TableHead>Notes</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {lines.map((line) => (
          <TableRow key={line.key}>
            <TableCell>{line.day}</TableCell>
            <TableCell>
              <Name label={line.subject} target={line.target} onDrill={onDrill} />
            </TableCell>
            <TableCell>{line.part}</TableCell>
            <TableCell>{line.work}</TableCell>
            <TableCell>{line.vendor}</TableCell>
            <TableCell className="text-right">{line.price === null ? "" : formatMoney(line.price)}</TableCell>
            <TableCell>{line.partNotes}</TableCell>
            <TableCell>{line.comment}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
