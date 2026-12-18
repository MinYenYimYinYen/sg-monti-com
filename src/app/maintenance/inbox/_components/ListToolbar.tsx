"use client";

import { useSelector } from "react-redux";
import { useAppDispatch } from "@/lib/hooks/redux";
import { inboxWorkspaceActions } from "@/app/maintenance/inbox/inboxWorkspaceSlice";
import { inboxWorkspaceSelect } from "@/app/maintenance/inbox/inboxWorkspaceSelect";
import { Input } from "@/style/components/input";
import { Label } from "@/style/components/label";
import { Switch } from "@/style/components/switch";

/**
 * The filter box and the "Show retired" switch over the current tab's list. The text is kept per
 * tab in the store, so switching tabs does not lose it. It sits outside the scrolling list.
 */
export function ListToolbar() {
  const dispatch = useAppDispatch();
  const tab = useSelector(inboxWorkspaceSelect.manageTab);
  const filter = useSelector(inboxWorkspaceSelect.filter)[tab];
  const showRetired = useSelector(inboxWorkspaceSelect.showRetired);

  return (
    <div className="flex items-center gap-3">
      <Input
        type="search"
        aria-label="Filter the list"
        placeholder="Filter..."
        value={filter}
        onChange={(event) => dispatch(inboxWorkspaceActions.setFilter({ tab, text: event.target.value }))}
      />
      <div className="flex shrink-0 items-center gap-2">
        <Switch
          id="manage-show-retired"
          checked={showRetired}
          onCheckedChange={(next) => dispatch(inboxWorkspaceActions.setShowRetired(next))}
        />
        <Label htmlFor="manage-show-retired" className="text-xs">
          Show retired
        </Label>
      </div>
    </div>
  );
}
