"use client";

import { RefreshCw } from "lucide-react";
import { useSelector } from "react-redux";
import { Button } from "@/style/components/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/style/components/table";
import { dateStrings } from "@/lib/primatives/dates/dateStrings";
import { studyProgressSelect } from "@/app/studyDecks/studyProgress/studyProgressSelect";
import { useStudyProgress } from "@/app/studyDecks/studyProgress/useStudyProgress";
import { learnerSelect } from "@/app/learn/admin/learnerSelect";
import { describeGoalDate, describeLearnerName } from "@/app/learn/admin/_lib/assignmentScreenLogic";
import {
  describeCardsSeen,
  describeLastAnswered,
  describeNeededPerDay,
  knewPercent,
  neededPerDay,
} from "@/app/learn/admin/_lib/progressScreenLogic";
import { STUDY_CONFIG } from "@/app/studyDecks/studyConfigConst";

/**
 * The report for one deck: a row per learner, people who have not studied first. Mount it with a
 * `key` per deck so the load fires again for each. It shows counts and the daily pace each learner
 * needs for their goal date, and no verdict on whether they are on track.
 */
export function ProgressReport({ deckKey }: { deckKey: string }) {
  const { refresh } = useStudyProgress({ deckKey });
  const reportByDeckKey = useSelector(studyProgressSelect.reportByDeckKey);
  const learnerByUserName = useSelector(learnerSelect.learnerByUserName);

  const report = reportByDeckKey[deckKey];
  if (report === undefined) return <p className="text-sm text-muted-foreground">Loading the report...</p>;

  const today = dateStrings.today();

  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {report.rows.length === 1 ? "1 learner" : `${report.rows.length} learners`} on a deck of{" "}
          {report.cardCount === 1 ? "1 card" : `${report.cardCount} cards`}. As of{" "}
          {new Date(report.generatedAt).toLocaleString()}.
        </p>
        <Button size="sm" variant="primary" intensity="soft" onClick={refresh}>
          <RefreshCw />
          Refresh
        </Button>
      </div>

      {report.rows.length === 0 ? (
        <p className="text-sm text-muted-foreground">No one has been assigned this deck.</p>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Learner</TableHead>
              <TableHead>Last answered</TableHead>
              <TableHead>Answers, last 7 days</TableHead>
              <TableHead>Cards seen</TableHead>
              <TableHead>Knew it</TableHead>
              <TableHead>Finish by</TableHead>
              <TableHead>Needed per day</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {report.rows.map((row) => {
              const learner = learnerByUserName.get(row.userName);
              const percent = knewPercent({ knewCount: row.knewCount, answerCount: row.answerCount });
              return (
                <TableRow key={row.assignmentKey} variant="alternating">
                  <TableCell>{learner === undefined ? row.userName : describeLearnerName(learner.user)}</TableCell>
                  <TableCell>{describeLastAnswered(row.daysSinceLastAnswer)}</TableCell>
                  <TableCell>{row.recentAnswerCount}</TableCell>
                  <TableCell>{describeCardsSeen({ cardsSeen: row.cardsSeen, cardCount: report.cardCount })}</TableCell>
                  <TableCell>{percent === null ? "" : `${percent}%`}</TableCell>
                  <TableCell>
                    {row.goalDate === null
                      ? ""
                      : `${row.goalDate} (${describeGoalDate({ goalDate: row.goalDate, today })})`}
                  </TableCell>
                  <TableCell>
                    {describeNeededPerDay(
                      neededPerDay({
                        cardCount: report.cardCount,
                        cardsSeen: row.cardsSeen,
                        goalDate: row.goalDate,
                        today,
                        goalBufferDays: STUDY_CONFIG.scheduling.goalBufferDays,
                      }),
                    )}
                  </TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      )}

      <p className="text-xs text-muted-foreground">
        This is each learner&apos;s own study record. It covers current employees only: deleting a user deletes
        their history. No exam result is recorded, so it shows what someone studied and not whether they passed.
      </p>
    </section>
  );
}
