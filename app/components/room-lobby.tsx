"use client";

import { useId, useState } from "react";
import { ROOM_CODE_PATTERN } from "@game-rules/protocol";

export const BUTTON = "min-h-11 px-4 py-2 rounded-lg font-bold text-sm disabled:opacity-40 disabled:cursor-not-allowed";

/** Name entry plus create-or-join-by-code, shared by every multiplayer game. */
export default function RoomLobby({ onCreate, onJoin, error, connecting }: { onCreate: (name: string) => void; onJoin: (code: string, name: string) => void; error: string | null; connecting: boolean }) {
  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const uid = useId();
  const trimmedName = name.trim();
  const validName = trimmedName.length > 0;
  const validCode = ROOM_CODE_PATTERN.test(code);
  return (
    <div aria-busy={connecting} className="w-full min-w-0 max-w-sm mx-auto mt-16 flex flex-col gap-4">
      <div className="flex flex-col gap-1 text-sm text-zinc-300">
        <label htmlFor={`${uid}-name`}>Your name</label>
        <input id={`${uid}-name`} value={name} onChange={e => setName(e.target.value)} maxLength={20} disabled={connecting}
          aria-describedby={`${uid}-name-hint`}
          className="bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 text-zinc-100 disabled:opacity-40" />
        <p id={`${uid}-name-hint`} className="text-xs text-zinc-500">Enter your name to create or join a room.</p>
      </div>
      <button type="button" onClick={() => onCreate(trimmedName)} disabled={!validName || connecting}
        className={`${BUTTON} bg-yellow-500 hover:bg-yellow-600 text-black`}>
        Create room
      </button>
      <div>
        <div className="flex gap-2">
          <input value={code} onChange={e => setCode(e.target.value.toUpperCase())} maxLength={6} aria-label="Room code"
            placeholder="ROOM CODE" disabled={connecting} aria-describedby={`${uid}-code-hint`}
            className="flex-1 min-w-0 bg-zinc-900 border border-zinc-700 rounded-lg px-3 py-2 tracking-widest uppercase disabled:opacity-40" />
          <button type="button" onClick={() => onJoin(code, trimmedName)} disabled={!validName || !validCode || connecting}
            className={`${BUTTON} bg-zinc-700 hover:bg-zinc-600 text-white shrink-0`}>
            Join
          </button>
        </div>
        <p id={`${uid}-code-hint`} className="text-xs text-zinc-500 mt-1">Enter the 6-character room code shared by the host.</p>
      </div>
      {connecting && (
        <p role="status" aria-live="polite" className="flex items-center gap-2 text-sm text-zinc-300">
          <span aria-hidden="true" className="inline-block h-4 w-4 shrink-0 animate-spin rounded-full border-2 border-zinc-600 border-t-yellow-400" />
          Connecting…
        </p>
      )}
      {error && <p role="alert" className="text-red-400 text-sm">{error}</p>}
    </div>
  );
}
