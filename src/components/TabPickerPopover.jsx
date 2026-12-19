import React, { useState } from "react";
import { Layers, Plus, X } from "lucide-react";

/**
 * Shared popover allowing 1-click assignment of a bill into an existing Tab or creating a new Tab inline.
 */
export default function TabPickerPopover({
  tabs = [],
  onSelectTab,
  onCreateAndSave,
  onClose,
  align = "right"
}) {
  const [newTabName, setNewTabName] = useState("");

  const handleCreate = (e) => {
    e.preventDefault();
    const clean = newTabName.trim();
    if (!clean) return;
    onCreateAndSave(clean);
    setNewTabName("");
    onClose();
  };

  return (
    <div
      onClick={(e) => e.stopPropagation()}
      className={`absolute top-full mt-2 ${
        align === "right" ? "right-0" : "left-0"
      } w-64 rounded-xl bg-[#ffffff] dark:bg-[#15171c] border-2 border-[#1c1917] dark:border-[#2e323b] shadow-hard-lg p-3 z-40 font-mono space-y-2.5`}
    >
      <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[#756f68]">
        <span className="flex items-center gap-1">
          <Layers className="w-3 h-3 text-[#0d9488]" />
          Choose Tab
        </span>
        <button
          type="button"
          onClick={onClose}
          className="text-[#756f68] hover:text-[#1c1917] dark:hover:text-white cursor-pointer"
          aria-label="Close tab selector"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>

      {tabs.length > 0 ? (
        <div className="space-y-1 max-h-40 overflow-y-auto pr-0.5">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                onSelectTab(tab.id);
                onClose();
              }}
              className="w-full text-left px-2.5 py-1.5 rounded-lg bg-[#f5f2eb] dark:bg-[#0f1115] hover:bg-[#e05332] hover:text-white text-xs font-bold border border-[#ded8cb] dark:border-[#2e323b] transition-colors cursor-pointer flex items-center justify-between"
            >
              <span className="truncate">{tab.name}</span>
              <span className="text-[10px] opacity-75 shrink-0 ml-2">{tab.bills?.length || 0} bills</span>
            </button>
          ))}
        </div>
      ) : (
        <p className="text-[11px] text-[#756f68]">No tabs yet. Create one below:</p>
      )}

      <form onSubmit={handleCreate} className="pt-2 border-t border-[#ded8cb] dark:border-white/10 flex gap-1.5">
        <input
          type="text"
          placeholder="New tab name..."
          value={newTabName}
          onChange={(e) => setNewTabName(e.target.value)}
          className="flex-1 min-w-0 px-2 py-1 text-[11px] rounded-md bg-[#f5f2eb] dark:bg-[#0f1115] border border-[#1c1917] dark:border-[#2e323b] text-[#1c1917] dark:text-[#f5f2eb] focus:outline-none focus:border-[#e05332]"
        />
        <button
          type="submit"
          className="px-2 py-1 rounded-md bg-[#0d9488] hover:bg-[#0f766e] text-white text-[11px] font-bold cursor-pointer flex items-center gap-0.5 shrink-0"
          title="Create tab and save bill"
        >
          <Plus className="w-3 h-3" />
          Add
        </button>
      </form>
    </div>
  );
}
