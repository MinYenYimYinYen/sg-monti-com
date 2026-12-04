import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { cn } from "@/style/utils";
import { describeKind } from "@/app/learn/_lib/studyScreenWording";
import type { StudyCardKind, StudyQueue } from "@/app/studyDecks/studySession/StudySessionTypes";

/**
 * The study screen's top bar: a way back, the deck's title, and today's New, Learning and Review
 * counts, with the type of the card on screen marked. The counts are the queue's, so the card on
 * screen is counted in its own group, and they fall as the learner answers. A learn-ahead card is
 * counted (and marked) as Learning.
 */
export function StudyTopBar({
  title,
  queue,
  currentKind,
}: {
  title: string;
  queue: StudyQueue;
  currentKind: StudyCardKind | null;
}) {
  const currentGroup = currentKind === null ? null : describeKind(currentKind);
  const counts = [
    { group: "New", label: "New", count: queue.newCards.length },
    { group: "Learning", label: "Learn", count: queue.learning.length + queue.learnAhead.length },
    { group: "Review", label: "Review", count: queue.reviews.length },
  ] as const;

  return (
    <div className="flex shrink-0 items-center gap-2 border-b border-border bg-card px-2 py-2">
      <Link
        href="/learn"
        aria-label="Back to my decks"
        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-primary hover:bg-primary/10"
      >
        <ChevronLeft className="h-6 w-6" />
      </Link>
      <span className="min-w-0 flex-1 truncate text-sm font-semibold text-foreground">{title}</span>
      <div className="flex shrink-0 gap-3 text-xs text-muted-foreground">
        {counts.map(({ group, label, count }) => (
          <span
            key={group}
            className={cn(group === currentGroup && "font-bold text-primary underline underline-offset-4")}
          >
            {label} {count}
          </span>
        ))}
      </div>
    </div>
  );
}
