import React, { useState, useRef } from "react";
import { Users, Minus, Plus, UserPlus, Check, X, Sparkles, Shuffle, Wallet } from "lucide-react";
import { AVATAR_COLORS, pickRandomUnusedName, RANDOM_NAME_POOL } from "../constants/index.js";
import { getMemberUpiId, saveMemberUpiId } from "../utils/upi.js";

function pruneRemovedFriendsFromItems(items, activeFriendIds) {
  const validSet = new Set(activeFriendIds);
  return items.map((item) => {
    const remaining = (item.sharedBy || []).filter((id) => validSet.has(id));
    return {
      ...item,
      sharedBy: remaining.length > 0 ? remaining : [...activeFriendIds]
    };
  });
}

export default function GroupManager({
  friends,
  setFriends,
  setItems,
  roundUp,
  setRoundUp,
  showToast,
  playTick,
  playBlipDown
}) {
  const [showAddFriend, setShowAddFriend] = useState(false);
  const [newFriendName, setNewFriendName] = useState("");
  const [editingFriendId, setEditingFriendId] = useState(null);
  const [editingUpiFriendId, setEditingUpiFriendId] = useState(null);
  const [upiDraft, setUpiDraft] = useState("");
  const addFriendInputRef = useRef(null);

  const handleSetPeopleCount = (count) => {
    playTick();
    const target = Math.max(0, Math.min(20, count));
    if (target === friends.length) return;

    if (target > friends.length) {
      const nextFriends = [...friends];
      for (let i = friends.length; i < target; i++) {
        nextFriends.push({
          id: `p_${Date.now()}_${i}`,
          name: pickRandomUnusedName(nextFriends, i),
          color: AVATAR_COLORS[i % AVATAR_COLORS.length],
          paid: false,
          paidAmount: 0
        });
      }
      setFriends(nextFriends);
    } else {
      const truncated = friends.slice(0, target);
      setFriends(truncated);
      if (setItems) {
        const remainingIds = truncated.map((f) => f.id);
        setItems((prev) => pruneRemovedFriendsFromItems(prev, remainingIds));
      }
    }
  };

  const handleRandomizeNames = () => {
    playTick();
    const shuffled = [...RANDOM_NAME_POOL];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }
    setFriends((prev) =>
      prev.map((f, idx) => ({
        ...f,
        name: shuffled[idx] || `Member ${idx + 1}`
      }))
    );
    showToast("Randomized member names");
  };

  const handleAddCustomFriend = (e) => {
    e.preventDefault();
    const name = newFriendName.trim() || pickRandomUnusedName(friends, friends.length);
    if (friends.length >= 20) {
      showToast("Maximum 20 people allowed");
      return;
    }

    playTick();
    const newFriend = {
      id: `p_${Date.now()}`,
      name,
      color: AVATAR_COLORS[friends.length % AVATAR_COLORS.length],
      upiId: getMemberUpiId(name) || "",
      paid: false,
      paidAmount: 0
    };

    setFriends((prev) => [...prev, newFriend]);
    setNewFriendName("");
    setShowAddFriend(false);
    showToast(`Added ${name} to group`);
  };

  const handleRemoveFriend = (friendId, e) => {
    if (e) e.stopPropagation();
    if (friends.length <= 0) return;

    playBlipDown?.();
    const friendToRemove = friends.find((f) => f.id === friendId);
    const remainingFriends = friends.filter((f) => f.id !== friendId);
    setFriends(remainingFriends);

    if (setItems) {
      const remainingIds = remainingFriends.map((f) => f.id);
      setItems((prev) => pruneRemovedFriendsFromItems(prev, remainingIds));
    }

    showToast(`Removed ${friendToRemove?.name || "person"}`);
  };

  const togglePaid = (id) => {
    playTick();
    setFriends((prev) =>
      prev.map((f) => (f.id === id ? { ...f, paid: !f.paid } : f))
    );
  };

  const handleUpdateName = (id, newName) => {
    setFriends((prev) =>
      prev.map((f) => {
        if (f.id !== id) return f;
        const nextName = newName.trim() || f.name;
        const existingUpi = f.upiId || getMemberUpiId(nextName) || "";
        return { ...f, name: nextName, upiId: existingUpi };
      })
    );
    setEditingFriendId(null);
  };

  const handleOpenUpiEditor = (friend) => {
    playTick?.();
    if (editingUpiFriendId === friend.id) {
      setEditingUpiFriendId(null);
      return;
    }
    setEditingUpiFriendId(friend.id);
    setUpiDraft(friend.upiId || getMemberUpiId(friend.name) || "");
  };

  const handleSaveMemberUpi = (e) => {
    e.preventDefault();
    const target = friends.find((f) => f.id === editingUpiFriendId);
    if (!target) return;
    const cleanVpa = upiDraft.trim();
    saveMemberUpiId(target.name, cleanVpa);
    setFriends((prev) =>
      prev.map((f) => (f.id === target.id ? { ...f, upiId: cleanVpa } : f))
    );
    playTick?.();
    setEditingUpiFriendId(null);
    showToast(cleanVpa ? `Saved UPI ID for ${target.name}` : `Cleared UPI ID for ${target.name}`);
  };

  return (
    <div className="bg-[#ffffff] dark:bg-[#15171c] rounded-xl p-5 border-2 border-[#1c1917] dark:border-[#2e323b] shadow-hard transition-all">
      <div className="flex items-center justify-between mb-4">
        <label className="text-xs font-mono font-bold uppercase tracking-wider text-[#756f68] dark:text-[#a39cae] flex items-center gap-1.5">
          <Users className="w-3.5 h-3.5 text-[#0d9488]" />
          Split Group ({friends.length} {friends.length === 1 ? "Person" : "People"})
        </label>

        {/* Stepper Buttons */}
        <div className="flex items-center gap-2">
          <button
            disabled={friends.length <= 0}
            onClick={() => handleSetPeopleCount(friends.length - 1)}
            className="w-8 h-8 rounded-md bg-[#f5f2eb] hover:bg-[#ede7dc] dark:bg-[#1e2129] dark:hover:bg-[#282d38] disabled:opacity-30 disabled:pointer-events-none flex items-center justify-center font-bold text-[#1c1917] dark:text-[#f5f2eb] border-2 border-[#1c1917] dark:border-[#2e323b] shadow-hard-sm active:translate-x-0.5 active:translate-y-0.5 active:shadow-none transition-all cursor-pointer"
            aria-label="Decrease group size"
          >
            <Minus className="w-4 h-4" />
          </button>
          <span className="font-black text-lg w-8 text-center font-mono select-none text-[#e05332] dark:text-[#f97316]">
            {friends.length}
          </span>
          <button
            disabled={friends.length >= 20}
            onClick={() => handleSetPeopleCount(friends.length + 1)}
            className="w-8 h-8 rounded-md bg-[#f5f2eb] hover:bg-[#ede7dc] dark:bg-[#1e2129] dark:hover:bg-[#282d38] disabled:opacity-30 disabled:pointer-events-none flex items-center justify-center font-bold text-[#1c1917] dark:text-[#f5f2eb] border-2 border-[#1c1917] dark:border-[#2e323b] shadow-hard-sm active:translate-x-0.5 active:translate-y-0.5 active:shadow-none transition-all cursor-pointer"
            aria-label="Increase group size"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Quick Group Presets & Add Friend Toggle */}
      <div className="flex items-center justify-between flex-wrap gap-2 mb-4">
        <div className="flex items-center flex-wrap gap-1.5">
          <span className="text-xs font-mono text-[#756f68] font-medium">Sizes:</span>
          {[1, 2, 3, 4, 5, 6, 8, 10].map((size) => (
            <button
              key={size}
              onClick={() => handleSetPeopleCount(size)}
              className={`px-2 py-0.5 text-xs font-mono font-bold rounded-md border-2 border-[#1c1917] dark:border-[#2e323b] transition-all cursor-pointer ${
                friends.length === size
                  ? "bg-[#e05332] text-white shadow-hard-sm"
                  : "bg-[#f5f2eb] dark:bg-[#1e2129] hover:bg-[#ede7dc] dark:hover:bg-[#282d38] text-[#1c1917] dark:text-[#f5f2eb]"
              }`}
            >
              {size}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3">
          {friends.length > 0 && (
            <button
              type="button"
              onClick={handleRandomizeNames}
              className="text-xs font-mono font-bold text-[#0d9488] hover:underline flex items-center gap-1 cursor-pointer"
              title="Assign random names"
            >
              <Shuffle className="w-3.5 h-3.5" />
              Shuffle
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setShowAddFriend(!showAddFriend);
              setTimeout(() => addFriendInputRef.current?.focus(), 50);
            }}
            className="text-xs font-mono font-bold text-[#e05332] hover:underline flex items-center gap-1 cursor-pointer"
          >
            <UserPlus className="w-3.5 h-3.5" />
            {showAddFriend ? "Cancel" : "+ Add Member"}
          </button>
        </div>
      </div>

      {/* Inline Add Person Form */}
      {showAddFriend && (
        <form
          onSubmit={handleAddCustomFriend}
          className="flex gap-2 mb-4 p-2.5 rounded-lg bg-[#f5f2eb] dark:bg-[#0f1115] border-2 border-[#1c1917] dark:border-[#2e323b] animate-fade-in"
        >
          <input
            ref={addFriendInputRef}
            type="text"
            placeholder="Member name (e.g. Guest)"
            value={newFriendName}
            onChange={(e) => setNewFriendName(e.target.value)}
            className="flex-1 px-3 py-1.5 text-xs font-mono rounded-md border border-[#ded8cb] dark:border-[#2e323b] bg-white dark:bg-[#181a20] text-[#1c1917] dark:text-[#f5f2eb] focus:outline-none focus:border-[#e05332]"
          />
          <button
            type="submit"
            className="px-3.5 py-1.5 rounded-md bg-[#e05332] hover:bg-[#c84324] text-white text-xs font-mono font-bold cursor-pointer transition-colors border-2 border-[#1c1917] dark:border-[#2e323b] shadow-hard-sm"
          >
            Add
          </button>
        </form>
      )}

      {/* Friend Chips Grid */}
      <div className="pt-2 border-t border-[#ded8cb] dark:border-white/10">
        {friends.length === 0 ? (
          <p className="text-[11px] font-mono text-[#756f68] dark:text-[#a39cae] py-2 text-center border border-dashed border-[#ded8cb] dark:border-white/10 rounded-lg">
            No members yet — tap <strong>+</strong>, pick a size, or click <strong>+ Add Member</strong>.
          </p>
        ) : (
        <span className="text-[11px] font-mono text-[#756f68] block mb-2.5">
          Tap name to edit, checkmark to toggle paid:
        </span>
        )}
        <div className="flex flex-wrap gap-2">
          {friends.map((friend) => {
            const isEditing = editingFriendId === friend.id;
            return (
              <div
                key={friend.id}
                className={`flex items-center gap-1.5 pl-1.5 pr-2 py-1 rounded-full border text-xs font-mono font-bold transition-all ${
                  friend.paid
                    ? "bg-[#0d9488]/10 border-[#0d9488]/40 text-[#0d9488]"
                    : "bg-[#f5f2eb] dark:bg-white/5 border-[#ded8cb] dark:border-white/10 text-[#1c1917] dark:text-[#f5f2eb]"
                }`}
              >
                <span
                  className="w-5 h-5 rounded-full flex items-center justify-center text-[10px] text-white font-bold select-none"
                  style={{ backgroundColor: friend.color }}
                >
                  {friend.name.charAt(0).toUpperCase()}
                </span>

                {isEditing ? (
                  <input
                    type="text"
                    defaultValue={friend.name}
                    autoFocus
                    onBlur={(e) => handleUpdateName(friend.id, e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") handleUpdateName(friend.id, e.target.value);
                    }}
                    className="w-20 bg-white dark:bg-[#181a20] text-[#1c1917] dark:text-[#f5f2eb] px-1 py-0.5 rounded border border-[#e05332] text-xs focus:outline-none"
                  />
                ) : (
                  <span
                    onClick={() => setEditingFriendId(friend.id)}
                    className="cursor-pointer hover:underline"
                    title="Click to rename"
                  >
                    {friend.name}
                  </span>
                )}

                <button
                  type="button"
                  onClick={() => handleOpenUpiEditor(friend)}
                  className={`p-0.5 rounded-full transition-colors cursor-pointer ${
                    friend.upiId || getMemberUpiId(friend.name)
                      ? "text-[#0d9488]"
                      : "text-[#756f68] hover:text-[#e05332]"
                  }`}
                  title={
                    friend.upiId || getMemberUpiId(friend.name)
                      ? `UPI: ${friend.upiId || getMemberUpiId(friend.name)} (click to edit)`
                      : `Set UPI ID for ${friend.name}`
                  }
                >
                  <Wallet className="w-3 h-3" />
                </button>

                <button
                  type="button"
                  onClick={() => togglePaid(friend.id)}
                  className="ml-1 p-0.5 hover:bg-[#ede7dc] dark:hover:bg-white/10 rounded-full transition-colors cursor-pointer"
                  title={friend.paid ? "Mark pending" : "Mark paid"}
                >
                  {friend.paid ? (
                    <Check className="w-3 h-3 text-[#0d9488]" />
                  ) : (
                    <span className="w-2 h-2 rounded-full bg-[#d97706] block" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={(e) => handleRemoveFriend(friend.id, e)}
                  className="p-0.5 hover:text-rose-600 rounded-full transition-colors cursor-pointer text-[#756f68] ml-0.5"
                  title={`Remove ${friend.name}`}
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            );
          })}
        </div>

        {editingUpiFriendId && (
          <form
            onSubmit={handleSaveMemberUpi}
            className="mt-3 p-2.5 rounded-lg bg-[#f5f2eb] dark:bg-[#0f1115] border-2 border-[#1c1917] dark:border-[#2e323b] flex items-center gap-2 font-mono animate-fade-in"
          >
            <Wallet className="w-3.5 h-3.5 text-[#0d9488] shrink-0" />
            <input
              type="text"
              value={upiDraft}
              onChange={(e) => setUpiDraft(e.target.value)}
              autoFocus
              placeholder={`UPI ID for ${friends.find((f) => f.id === editingUpiFriendId)?.name || "member"} (e.g. name@upi)`}
              className="flex-1 min-w-0 px-2.5 py-1 text-xs rounded-md border border-[#ded8cb] dark:border-[#2e323b] bg-white dark:bg-[#181a20] text-[#1c1917] dark:text-[#f5f2eb] focus:outline-none focus:border-[#e05332]"
            />
            <button
              type="submit"
              className="px-2.5 py-1 rounded-md bg-[#0d9488] hover:bg-[#0f766e] text-white text-[11px] font-bold border border-[#1c1917] cursor-pointer shrink-0"
            >
              Save
            </button>
            <button
              type="button"
              onClick={() => setEditingUpiFriendId(null)}
              className="p-1 text-[#756f68] hover:text-[#1c1917] dark:hover:text-white cursor-pointer"
              aria-label="Cancel UPI edit"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </form>
        )}
      </div>

      {/* Round Up Toggle Switch */}
      <div className="mt-5 pt-4 border-t border-[#ded8cb] dark:border-white/10 flex items-center justify-between gap-3">
        <div className="space-y-0.5">
          <div className="flex items-center gap-1.5 font-bold text-sm text-[#1c1917] dark:text-[#f5f2eb]">
            <Sparkles className="w-4 h-4 text-[#d97706]" />
            Round up per person
          </div>
          <p className="text-xs text-[#756f68] dark:text-[#a39cae]">
            Rounds shares to whole currency; spare cents go to server tip bonus.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            playTick();
            setRoundUp(!roundUp);
          }}
          className={`w-12 h-6 flex items-center rounded-full p-1 cursor-pointer transition-colors shrink-0 border-2 border-[#1c1917] dark:border-[#2e323b] ${
            roundUp ? "bg-[#e05332] justify-end" : "bg-[#ded8cb] dark:bg-[#2a2e39] justify-start"
          }`}
          aria-pressed={roundUp}
          aria-label="Toggle round up per person"
        >
          <span className="w-3.5 h-3.5 rounded-full bg-white shadow-xs transform transition-transform" />
        </button>
      </div>
    </div>
  );
}
