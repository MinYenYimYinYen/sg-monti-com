import type { CardAnswer } from "@/app/studyDecks/studySections/studyCards/StudyCardTypes";

/** An answer in the shape it is stored in: a sentence, a list, or numbered steps. */
export function AnswerView({ answer }: { answer: CardAnswer }) {
  switch (answer.format) {
    case "text":
      return <p className="whitespace-pre-line text-base text-foreground">{answer.text}</p>;
    case "points":
      return (
        <ul className="list-disc space-y-1 pl-5 text-base text-foreground">
          {answer.points.map((point, index) => (
            <li key={index}>{point}</li>
          ))}
        </ul>
      );
    case "steps":
      return (
        <ol className="list-decimal space-y-1 pl-5 text-base text-foreground">
          {answer.steps.map((step, index) => (
            <li key={index}>{step}</li>
          ))}
        </ol>
      );
  }
}
