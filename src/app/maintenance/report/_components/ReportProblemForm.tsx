"use client";

import { useState } from "react";
import { useSelector } from "react-redux";
import { authSelect } from "@/app/auth/authSelect";
import { useSubmitMaintenanceRequest } from "@/app/equipment/maintenanceRequest/useSubmitMaintenanceRequest";
import { KioskSignInFields } from "@/app/equipment/_components/KioskSignIn";
import { Button } from "@/style/components/button";

/**
 * The tech's one box: a plain note about what is wrong. On a shared kiosk the tech also types their
 * own name and password, which the server checks to name the author. The password is kept in this
 * component only and cleared after every attempt. The request key is minted once per note, so sending
 * the same note again files nothing new. Mount it inside the `maintenanceRequests.write` gate.
 */
export function ReportProblemForm() {
  const isKiosk = useSelector(authSelect.isKiosk);
  const { submitMaintenanceRequest } = useSubmitMaintenanceRequest();

  const [requestId, setRequestId] = useState(() => crypto.randomUUID());
  const [techComment, setTechComment] = useState("");
  const [userName, setUserName] = useState("");
  const [password, setPassword] = useState("");
  const [isSending, setIsSending] = useState(false);

  const canSend =
    !isSending && techComment.trim() !== "" && (!isKiosk || (userName.trim() !== "" && password !== ""));

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!canSend) return;
    setIsSending(true);
    const filed = await submitMaintenanceRequest({
      requestId,
      techComment: techComment.trim(),
      ...(isKiosk ? { credentials: { userName: userName.trim(), password } } : {}),
    });
    setPassword("");
    setIsSending(false);
    if (filed) {
      setTechComment("");
      setUserName("");
      setRequestId(crypto.randomUUID());
    }
  }

  return (
    <div className="h-full overflow-y-auto">
      <form
        onSubmit={handleSubmit}
        className="mx-auto flex max-w-xl flex-col gap-4 p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]"
      >
        <h1 className="text-2xl font-bold text-foreground">Report a problem</h1>
        <p className="text-sm text-muted-foreground">
          Tell Kevin what is wrong, in your own words. Say which truck or machine if you can.
        </p>

        <textarea
          className="min-h-32 w-full rounded-md border border-input bg-card px-3 py-2 text-base shadow-sm placeholder:text-muted-foreground/50 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring md:text-sm"
          value={techComment}
          placeholder="Truck 8 is leaking everywhere"
          onChange={(event) => setTechComment(event.target.value)}
        />

        {isKiosk && (
          <div className="flex flex-col gap-3">
            <p className="text-sm text-muted-foreground">Sign your request with your own login.</p>
            <KioskSignInFields
              idPrefix="report"
              userName={userName}
              password={password}
              onUserNameChange={setUserName}
              onPasswordChange={setPassword}
            />
          </div>
        )}

        <Button type="submit" disabled={!canSend}>
          Send
        </Button>
      </form>
    </div>
  );
}
