import type { DeckStanding } from "@/app/studyDecks/studySession/StudySessionTypes";

/**
 * A segmented bar of a deck: learned, learning and not started. The widths are shares of the whole
 * deck, set inline because they are data and not a brand color. An empty deck is drawn as an empty bar.
 */
export function StandingBar({
  learned,
  learning,
  notStarted,
  totalCards,
}: Pick<DeckStanding, "learned" | "learning" | "notStarted" | "totalCards">) {
  const share = (count: number) => (totalCards === 0 ? 0 : (count / totalCards) * 100);

  return (
    <div
      role="img"
      aria-label={`${learned} learned, ${learning} learning, ${notStarted} not started`}
      className="flex h-3 w-full overflow-hidden rounded-full bg-muted"
    >
      <div className="h-full bg-accent" style={{ width: `${share(learned)}%` }} />
      <div className="h-full bg-primary/50" style={{ width: `${share(learning)}%` }} />
    </div>
  );
}
