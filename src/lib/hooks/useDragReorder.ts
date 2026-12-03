import { useState } from "react";
import { moveKeyToIndex } from "@/lib/primatives/typeUtils/reorderKeys";

/**
 * The four handlers one row of a drag-to-reorder list needs, bound to that row's key. Spread them
 * onto the row's component; each is a prop, so each ends in `Action`.
 */
export type DragRowHandlers = {
  onDragStartAction: (event: React.DragEvent) => void;
  onDragOverAction: (event: React.DragEvent) => void;
  onDropAction: (event: React.DragEvent) => void;
  onDragEndAction: () => void;
};

/**
 * Drag-to-reorder for a list of keyed rows, using the browser's own drag events (the same approach
 * as the pace employees screen, with the dragged row identified by key instead of index).
 *
 * While a row is dragged the hook reorders a local copy of the keys on every `dragover`, so the
 * list follows the pointer. That copy exists only during the drag: a drop hands the new order to
 * `commitOrderAction` and clears it, and the list shown is then the caller's own `keys` again. The
 * caller must therefore update its source of truth when `commitOrderAction` is called (an optimistic
 * update in the slice), or the list would snap back until the server answers. A drag that ends
 * without a drop, or a drop that changes nothing, sends nothing.
 *
 * `isEnabled` false makes the rows not draggable (no capability, or a reorder already in flight).
 */
export function useDragReorder({
  keys,
  isEnabled,
  commitOrderAction,
}: {
  keys: string[];
  isEnabled: boolean;
  commitOrderAction: (orderedKeys: string[]) => void;
}) {
  const [draggingKey, setDraggingKey] = useState<string | null>(null);
  const [dragOrder, setDragOrder] = useState<string[] | null>(null);

  function endDrag() {
    setDraggingKey(null);
    setDragOrder(null);
  }

  function handlersFor(key: string): DragRowHandlers {
    return {
      onDragStartAction: (event) => {
        if (!isEnabled) {
          event.preventDefault();
          return;
        }
        // Firefox does not start a drag that carries no data.
        event.dataTransfer.effectAllowed = "move";
        event.dataTransfer.setData("text/plain", key);
        setDraggingKey(key);
        setDragOrder(keys);
      },
      onDragOverAction: (event) => {
        if (draggingKey === null || dragOrder === null) return;
        // Without this the browser refuses the drop.
        event.preventDefault();
        const moved = moveKeyToIndex({ keys: dragOrder, key: draggingKey, toIndex: dragOrder.indexOf(key) });
        if (moved !== null) setDragOrder(moved);
      },
      onDropAction: (event) => {
        event.preventDefault();
        if (dragOrder !== null && dragOrder.some((orderedKey, index) => orderedKey !== keys[index])) {
          commitOrderAction(dragOrder);
        }
        endDrag();
      },
      onDragEndAction: endDrag,
    };
  }

  return { displayedKeys: dragOrder ?? keys, draggingKey, handlersFor };
}
