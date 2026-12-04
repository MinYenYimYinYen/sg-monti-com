import { GatedPanel } from "@/app/permission/_components/GatedPanel";
import { MyDecksContent } from "@/app/learn/_components/MyDecksContent";
import { can } from "@/permission/can";

/**
 * The learner's entry point. `studySession.read` is the right to use the learner's own ops, and the
 * server keeps each handler to the caller's own decks. There is no `learn/layout.tsx`, because it
 * would also wrap `learn/admin`.
 */
export default function LearnPage() {
  return (
    <GatedPanel requirement={can.studySession.read}>
      <MyDecksContent />
    </GatedPanel>
  );
}
