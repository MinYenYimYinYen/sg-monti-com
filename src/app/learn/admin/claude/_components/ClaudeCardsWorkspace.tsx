"use client";

import Link from "next/link";
import { useSelector } from "react-redux";
import { ArrowLeft } from "lucide-react";
import { Button } from "@/style/components/button";
import { Notice } from "@/app/permission/_components/Notice";
import { ClaudeCardsConversation, DECKS_HREF } from "@/app/learn/admin/claude/_components/ClaudeCardsConversation";
import { claudeCardsSelect } from "@/app/learn/admin/claude/claudeCardsSelect";

/**
 * The card-writing screen. It is opened from a section's "Write cards with Claude" button, which sets
 * where the cards will go, so there is nothing to pick here. Visited directly with no section, it says
 * where to start from. Mounted inside the capability gates, so the PDF list loads only once the gate is
 * open. The conversation is in the store, so leaving for the deck screen and coming back keeps it.
 */
export function ClaudeCardsWorkspace() {
  const target = useSelector(claudeCardsSelect.target);

  if (target === null) {
    return (
      <div className="h-full overflow-y-auto">
        <div className="flex max-w-xl flex-col items-start gap-3 p-6">
          <Notice>
            Cards are written for a section. Open a deck, choose a section, and use &quot;Write cards with Claude&quot;
            above its cards.
          </Notice>
          <Button asChild size="sm" variant="outline">
            <Link href={DECKS_HREF}>
              <ArrowLeft />
              Back to the decks
            </Link>
          </Button>
        </div>
      </div>
    );
  }
  // Keyed by section so what is loaded for it starts fresh if the section ever changes under this screen.
  return <ClaudeCardsConversation key={`${target.deckKey}:${target.sectionKey}`} target={target} />;
}
