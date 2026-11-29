"use client";
// Header icon for the revision to-do: hover peeks at the collapsed island, click opens the full list.
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { ListTodo } from "lucide-react";
import "./study-todo.css";

const load = () => import("./StudyTodo");
const StudyTodo = lazy(load);

export function HeaderTodo() {
  const [mode, setMode] = useState<"closed" | "peek" | "open">("closed");
  const box = useRef<HTMLDivElement>(null);
  const leave = useRef<number>(0);

  useEffect(() => {
    if (mode !== "open") return;
    const down = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setMode("closed"); };
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") setMode("closed"); };
    document.addEventListener("pointerdown", down); document.addEventListener("keydown", key);
    return () => { document.removeEventListener("pointerdown", down); document.removeEventListener("keydown", key); };
  }, [mode]);

  const enter = () => { clearTimeout(leave.current); void load(); setMode((m) => (m === "closed" ? "peek" : m)); };
  const exit = () => { leave.current = window.setTimeout(() => setMode((m) => (m === "peek" ? "closed" : m)), 180); };

  // Right-aligned under the icon, shifted so the island never runs off the left edge on narrow screens.
  const fit = () => {
    const rect = box.current?.getBoundingClientRect();
    if (!rect || typeof window === "undefined") return undefined;
    const width = Math.min(440, window.innerWidth - 32);
    const overflow = 16 - (rect.right - width);
    return { width, right: overflow > 0 ? -overflow : 0 };
  };

  return (
    <div className="header-todo" ref={box} onPointerEnter={(e) => { if (e.pointerType !== "touch") enter(); }} onPointerLeave={(e) => { if (e.pointerType !== "touch") exit(); }}>
      <button className="workspace-settings header-todo-button" aria-expanded={mode === "open"} aria-label="Revision to-do" title="Revision to-do"
        onFocus={() => void load()} onClick={() => setMode((m) => (m === "open" ? "closed" : "open"))}>
        <ListTodo size={18} />
      </button>
      {mode !== "closed" && <div className={`header-todo-pop ${mode === "open" ? "is-open" : ""}`} style={fit()} role={mode === "open" ? "dialog" : undefined} aria-label="Revision to-do">
        <Suspense fallback={null}><StudyTodo page="header" open={mode === "open"} onOpenChange={(o) => setMode(o ? "open" : "closed")} /></Suspense>
      </div>}
    </div>
  );
}
