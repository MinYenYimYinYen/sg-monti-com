"use client";

import { useSelector } from "react-redux";
import { Button } from "@/style/components/button";
import { can } from "@/permission/can";
import { userCapabilitiesSelect } from "@/app/permission/userCapabilities/userCapabilitiesSelect";
import { AnswerView } from "@/app/learn/_components/AnswerView";
import { studySectionSelect } from "@/app/studyDecks/studySections/studySectionSelect";
import { PictureRegionPreview } from "@/app/learn/admin/claude/_components/PictureRegionPreview";
import { commonsFilePageUrl, commonsPreviewUrl } from "@/app/learn/admin/claude/_tools/commonsLogic";
import { COMMONS_PREVIEW_WIDTH_PX } from "@/app/learn/admin/claude/claudeCardsConst";
import { findConversationPdfKey } from "@/app/learn/admin/claude/claudeCardsLogic";
import { claudeCardsSelect } from "@/app/learn/admin/claude/claudeCardsSelect";
import { useClaudeCards } from "@/app/learn/admin/claude/useClaudeCards";

/**
 * The cards Claude last delivered, read only. The manager changes them by asking Claude, which delivers
 * the whole list again, so what is shown is always exactly what Claude holds. The numbers are the ones
 * Claude was given in the tool result, so "drop card 6" means the same thing to both.
 *
 * Approve saves the cards into the chosen section. It is off while a prompt is being answered, because
 * the list on screen may be replaced when the answer ends, and while the cards are being saved.
 */
export function ProposalsPanel() {
  const { approveProposal } = useClaudeCards();
  const proposal = useSelector(claudeCardsSelect.pendingProposal);
  const target = useSelector(claudeCardsSelect.target);
  const pendingText = useSelector(claudeCardsSelect.pendingText);
  const isApproving = useSelector(claudeCardsSelect.isApproving);
  const sectionByKey = useSelector(studySectionSelect.docByKey);
  const allows = useSelector(userCapabilitiesSelect.allows);
  const heldPageReferences = useSelector(claudeCardsSelect.heldPageReferences);
  const pdfKey = findConversationPdfKey(heldPageReferences);

  if (proposal === null) {
    return (
      <div className="flex flex-col gap-2 p-4">
        <h2 className="text-sm font-semibold">Proposed cards</h2>
        <p className="text-sm text-muted-foreground">
          Cards Claude proposes will show here. Ask for changes in the chat and Claude delivers the whole list again.
        </p>
      </div>
    );
  }

  const sectionTitle = target === null ? null : (sectionByKey.get(target.sectionKey)?.title ?? null);
  const canWrite = allows(can.studyCards.write);
  const isBusy = pendingText !== null || isApproving;
  const hasPictures = proposal.cards.some((card) => card.picture !== null || card.commonsPhoto !== null);

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-border p-3">
        <div className="flex flex-col">
          <h2 className="text-sm font-semibold">Proposed cards</h2>
          <span className="text-xs text-muted-foreground">
            {proposal.cards.length} {proposal.cards.length === 1 ? "card" : "cards"}
            {sectionTitle === null ? "" : `, for the section "${sectionTitle}"`}
          </span>
        </div>
        <Button size="sm" disabled={isBusy || !canWrite || target === null} onClick={approveProposal}>
          {isApproving ? "Saving..." : "Approve and save cards"}
        </Button>
      </div>
      {hasPictures && (
        <p className="shrink-0 border-b border-border bg-accent/10 px-3 py-2 text-xs text-muted-foreground">
          Approve saves each picture with its card, exactly as shown here. Ask Claude to adjust a box if it is wrong.
        </p>
      )}
      <div className="min-h-0 flex-1 overflow-y-auto">
        <ol className="flex flex-col gap-3 p-3">
          {proposal.cards.map((card) => (
            <li key={card.number} className="flex flex-col gap-2 rounded-md border border-border bg-card p-3">
              <div className="flex items-start justify-between gap-3">
                <p className="text-sm font-semibold text-foreground">
                  {card.number}. {card.prompt}
                </p>
                <span className="shrink-0 text-xs text-muted-foreground">PDF page {card.sourcePage}</span>
              </div>
              <AnswerView answer={card.answer} />
              {card.commonsPhoto !== null ? (
                <div className="flex flex-col gap-1">
                  <span className="text-xs text-muted-foreground">
                    Photo from Wikimedia Commons, saved with the card and credited in its note.{" "}
                    <a
                      className="underline"
                      href={commonsFilePageUrl(card.commonsPhoto.fileTitle)}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Check the source
                    </a>
                  </span>
                  {/* A plain img: it is Wikimedia's own file, shown at this size for the manager to judge. */}
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={commonsPreviewUrl({ fileTitle: card.commonsPhoto.fileTitle, widthPx: COMMONS_PREVIEW_WIDTH_PX })}
                    alt={card.commonsPhoto.fileTitle}
                    className="max-w-full rounded-md border border-border"
                    style={{ width: COMMONS_PREVIEW_WIDTH_PX }}
                  />
                </div>
              ) : card.picture !== null && pdfKey !== null ? (
                <div className="flex flex-col gap-1">
                  <span className="text-xs text-muted-foreground">Picture, from PDF page {card.picture.page}:</span>
                  <PictureRegionPreview
                    key={`${pdfKey}:${card.picture.page}:${card.picture.x}:${card.picture.y}:${card.picture.width}:${card.picture.height}`}
                    pdfKey={pdfKey}
                    picture={card.picture}
                  />
                </div>
              ) : (
                <span className="text-xs text-muted-foreground">No picture</span>
              )}
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}
