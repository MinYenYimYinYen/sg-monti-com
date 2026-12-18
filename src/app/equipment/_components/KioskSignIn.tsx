"use client";

import { useRef, useState } from "react";
import type { SubmitterCredentials } from "@/app/equipment/maintenanceRequest/MaintenanceRequestTypes";
import { Button } from "@/style/components/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/style/components/dialog";
import { Input } from "@/style/components/input";
import { Label } from "@/style/components/label";

type KioskSignInFieldsProps = {
  /** Prefix for the field ids, so two sets on one page do not collide. */
  idPrefix: string;
  userName: string;
  password: string;
  onUserNameChange: (value: string) => void;
  onPasswordChange: (value: string) => void;
};

/**
 * The user name and password a person types on the shared kiosk to name themselves as the author of
 * an act. The names and autocomplete values keep the browser from filling in the kiosk's own login.
 */
export function KioskSignInFields({
  idPrefix,
  userName,
  password,
  onUserNameChange,
  onPasswordChange,
}: KioskSignInFieldsProps) {
  return (
    <>
      <div className="flex flex-col gap-1">
        <Label htmlFor={`${idPrefix}-userName`}>User name</Label>
        <Input
          id={`${idPrefix}-userName`}
          name="submitterName"
          value={userName}
          autoComplete="off"
          onChange={(event) => onUserNameChange(event.target.value)}
        />
      </div>
      <div className="flex flex-col gap-1">
        <Label htmlFor={`${idPrefix}-password`}>Password</Label>
        <Input
          id={`${idPrefix}-password`}
          name="submitterSecret"
          type="password"
          value={password}
          autoComplete="new-password"
          onChange={(event) => onPasswordChange(event.target.value)}
        />
      </div>
    </>
  );
}

/**
 * Asks whoever is at a kiosk to sign an act with their own login. `askSignIn` opens the dialog and
 * resolves with what was typed, or null when cancelled. The password lives only in the dialog's
 * form, which is unmounted on every close, so it is gone after each attempt. Render `dialog` once.
 */
export function useKioskSignInDialog() {
  const [prompt, setPrompt] = useState<string | null>(null);
  const resolver = useRef<((signIn: SubmitterCredentials | null) => void) | null>(null);

  function askSignIn(message: string) {
    return new Promise<SubmitterCredentials | null>((resolve) => {
      resolver.current = resolve;
      setPrompt(message);
    });
  }

  function finish(signIn: SubmitterCredentials | null) {
    resolver.current?.(signIn);
    resolver.current = null;
    setPrompt(null);
  }

  const dialog = (
    <Dialog open={prompt !== null} onOpenChange={(open) => !open && finish(null)}>
      <DialogContent className="max-w-sm">
        {prompt !== null && <SignInForm prompt={prompt} onDone={finish} />}
      </DialogContent>
    </Dialog>
  );

  return { askSignIn, dialog };
}

function SignInForm({
  prompt,
  onDone,
}: {
  prompt: string;
  onDone: (signIn: SubmitterCredentials | null) => void;
}) {
  const [userName, setUserName] = useState("");
  const [password, setPassword] = useState("");
  const canContinue = userName.trim() !== "" && password !== "";

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        if (canContinue) onDone({ userName: userName.trim(), password });
      }}
    >
      <DialogHeader>
        <DialogTitle>{prompt}</DialogTitle>
      </DialogHeader>
      <KioskSignInFields
        idPrefix="kiosk-dialog"
        userName={userName}
        password={password}
        onUserNameChange={setUserName}
        onPasswordChange={setPassword}
      />
      <DialogFooter>
        <Button type="button" variant="outline" onClick={() => onDone(null)}>
          Cancel
        </Button>
        <Button type="submit" disabled={!canContinue}>
          Continue
        </Button>
      </DialogFooter>
    </form>
  );
}
