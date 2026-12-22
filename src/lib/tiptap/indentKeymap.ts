import { Extension } from "@tiptap/core";

/**
 * Tab and Shift+Tab indent and outdent list items instead of moving browser focus out of the editor.
 * Inside a table the keys are left to the table extension (cell navigation). Anywhere else the key is
 * swallowed so focus stays in the editor.
 */
export const IndentKeymap = Extension.create({
  name: "indentKeymap",

  addKeyboardShortcuts() {
    const handle = (direction: "sink" | "lift") => () => {
      const { editor } = this;
      if (editor.isActive("listItem")) {
        if (direction === "sink") editor.commands.sinkListItem("listItem");
        else editor.commands.liftListItem("listItem");
        return true;
      }
      if (editor.isActive("table")) return false;
      return true;
    };
    return {
      Tab: handle("sink"),
      "Shift-Tab": handle("lift"),
    };
  },
});
