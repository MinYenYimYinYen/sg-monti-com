import { AccordionContent, AccordionItem, AccordionTrigger } from "@/style/components/accordion";
import { CountDot } from "./CountDot";

// One accordion section of the tray. It renders nothing when nothing is waiting, so the tray lists only
// what needs attention. Who may see the section is decided outside, by a `GatedPanel renderNull`.
export function NotificationSection({
  value,
  title,
  count,
  children,
}: {
  value: string;
  title: string;
  count: number;
  children: React.ReactNode;
}) {
  if (count === 0) return null;

  return (
    <AccordionItem value={value} className="last:border-b-0">
      <AccordionTrigger>
        <span className="flex items-center gap-2">
          {title}
          <CountDot count={count} />
        </span>
      </AccordionTrigger>
      <AccordionContent>{children}</AccordionContent>
    </AccordionItem>
  );
}
