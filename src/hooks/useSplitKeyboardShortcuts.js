import { useEffect } from "react";

/**
 * Registers global workspace keyboard shortcuts outside form input fields.
 */
export function useSplitKeyboardShortcuts({
  onSelectTab,
  onCopySummary,
  onSaveHistory,
  onToggleTheme,
  onToggleMode,
  onReset,
  onOpenHelp
}) {
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (["INPUT", "TEXTAREA", "SELECT"].includes(e.target?.tagName)) {
        return;
      }
      if (e.metaKey || e.ctrlKey || e.altKey) {
        return;
      }

      const key = e.key.toLowerCase();
      if (key === "1") {
        onSelectTab("calc");
      } else if (key === "2") {
        onSelectTab("settle");
      } else if (key === "3") {
        onSelectTab("analytics");
      } else if (key === "4") {
        onSelectTab("history");
      } else if (key === "5") {
        onSelectTab("tabs");
      } else if (key === "c") {
        e.preventDefault();
        onCopySummary();
      } else if (key === "s") {
        e.preventDefault();
        onSaveHistory();
      } else if (key === "t") {
        e.preventDefault();
        onToggleTheme();
      } else if (key === "m") {
        e.preventDefault();
        onToggleMode();
      } else if (key === "r") {
        e.preventDefault();
        onReset();
      } else if (e.key === "?") {
        e.preventDefault();
        onOpenHelp();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onSelectTab, onCopySummary, onSaveHistory, onToggleTheme, onToggleMode, onReset, onOpenHelp]);
}
