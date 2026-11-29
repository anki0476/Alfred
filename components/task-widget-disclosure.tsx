"use client";
// Task widget with disclosure animation (adapted from watermelon's task-widget-disclosure for Alfred):
// collapsed it shows the title, progress, priority and status; open it lists every task, which can be
// ticked, opened (links) or removed, plus quick-action chips and an inline "add a task" row.
import React, { useRef, useState } from "react";
import { motion, AnimatePresence, LayoutGroup } from "motion/react";
import { Check, ChevronDown, X } from "lucide-react";
import { Flag01Icon, TaskDaily01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { BiSolidHourglassBottom } from "react-icons/bi";
import { IoIosCheckmarkCircleOutline } from "react-icons/io";

export interface Subtask {
  id: string;
  title: string;
  completed: boolean;
  note?: string;
  href?: string;
  removable?: boolean;
}
export interface TaskChip {
  label: string;
  icon: React.ReactNode;
  href?: string;
  onClick?: () => void;
}
export interface TaskData {
  title: string;
  progress: number;
  completedCount: number;
  totalCount: number;
  priority: string;
  status: string;
  subtasks: Subtask[];
  chips: TaskChip[];
  more?: { label: string; href: string };
  empty?: string;
}
interface Props {
  data: TaskData;
  id?: string;
  defaultOpen?: boolean;
  busyId?: string | null;
  adding?: boolean;
  onToggle?: (task: Subtask) => void;
  onRemove?: (task: Subtask) => void;
  onAdd?: (title: string) => void;
  onAddingChange?: (adding: boolean) => void;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
}

const priorityTone: Record<string, [string, string, string]> = {
  Urgent: ["bg-red-100 text-red-600 dark:bg-red-950 dark:text-red-400", "bg-red-50 dark:bg-neutral-900", "text-red-700 dark:text-red-400"],
  High: ["bg-orange-100 text-orange-700 dark:bg-orange-950 dark:text-orange-300", "bg-orange-50 dark:bg-neutral-900", "text-orange-700 dark:text-orange-300"],
  Normal: ["bg-neutral-100 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300", "bg-neutral-50 dark:bg-neutral-900", "text-neutral-600 dark:text-neutral-300"],
};
const statusTone: Record<string, [string, string, string]> = {
  "In progress": ["bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300", "bg-amber-50 dark:bg-neutral-900", "text-amber-700 dark:text-amber-300"],
  "All done": ["bg-green-100 text-green-700 dark:bg-green-950 dark:text-green-300", "bg-green-50 dark:bg-neutral-900", "text-green-700 dark:text-green-300"],
};
const neutralTone = priorityTone.Normal;

function ProgressFill({ progress }: { progress: number }) {
  return (
    <motion.div layoutId="progress-fill" className="relative h-full overflow-hidden rounded-full bg-green-500" style={{ width: `${progress}%` }}>
      <motion.div initial={{ x: "-100%" }} animate={{ x: "100%" }} transition={{ repeat: Infinity, duration: 1.5, ease: "linear" }}
        className="absolute inset-0 h-full w-full" style={{ background: "linear-gradient(90deg, transparent, rgba(255,255,255,0.4), transparent)" }} />
    </motion.div>
  );
}

export const TaskWidget: React.FC<Props> = ({ data, id = "task-widget", defaultOpen = false, busyId, adding = false, onToggle, onRemove, onAdd, onAddingChange, open, onOpenChange }) => {
  const [ownOpen, setOwnOpen] = useState(defaultOpen);
  const isOpen = open ?? ownOpen;
  const setIsOpen = (next: boolean) => { setOwnOpen(next); onOpenChange?.(next); };
  const [draft, setDraft] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);
  const Transition = { ease: [0.25, 0.1, 0.25, 1], duration: 0.3 } as const;
  React.useEffect(() => { if (adding && window.matchMedia("(pointer: fine)").matches) inputRef.current?.focus(); }, [adding]);
  const submit = () => { const t = draft.trim(); if (!t) return; onAdd?.(t.slice(0, 120)); setDraft(""); inputRef.current?.focus(); };

  return (
    <LayoutGroup id={id}>
      <motion.div
        layout
        initial={false}
        transition={Transition}
        className={`task-widget relative w-full overflow-hidden border-2 border-neutral-100 bg-white shadow-xl transition-colors select-none sm:w-[440px] dark:border-neutral-800 dark:bg-neutral-950 ${
          isOpen ? "rounded-[24px] p-5 sm:rounded-[26px] sm:p-[22px]" : "cursor-pointer rounded-[20px] p-3 sm:p-[12px]"
        }`}
        onClick={() => { if (!isOpen) setIsOpen(true); }}
      >
        {/* --- Header --- */}
        <div className="relative z-10 flex items-center justify-between gap-2">
          <motion.button
            type="button"
            layout="position"
            transition={Transition}
            aria-expanded={isOpen}
            onClick={(e) => { e.stopPropagation(); setIsOpen(!isOpen); }}
            className={`flex min-w-0 cursor-pointer items-center gap-2 text-left ${isOpen ? "bg-transparent" : "bg-neutral-50 dark:bg-neutral-900"} rounded-lg py-0.5 pr-2 pl-1.5 transition-colors`}
          >
            <motion.div layout transition={Transition}
              className={`my-0.5 flex shrink-0 items-center justify-center rounded-lg border-[1.7px] border-neutral-200 bg-white transition-colors dark:border-neutral-700 dark:bg-neutral-900 ${isOpen ? "h-10 w-10 sm:h-12 sm:w-12" : "size-7 sm:size-8"}`}>
              <HugeiconsIcon icon={TaskDaily01Icon} size={isOpen ? 22 : 16} className="text-neutral-400 dark:text-neutral-500" strokeWidth={1.5} />
            </motion.div>
            <motion.h2 layout transition={Transition}
              className={`origin-left truncate font-semibold text-neutral-800 transition-colors dark:text-neutral-100 ${isOpen ? "text-xl sm:text-3xl" : "text-sm whitespace-nowrap sm:text-base"}`}>
              {data.title}
            </motion.h2>
          </motion.button>

          <AnimatePresence mode="popLayout" initial={false}>
            {!isOpen ? (
              <motion.div key="collapsed-progress" initial={{ opacity: 0, scale: 0.9, x: 10 }} animate={{ opacity: 1, scale: 1, x: 0 }} exit={{ opacity: 0, scale: 0.9, x: 10 }} transition={{ duration: 0.15 }} className="flex items-center gap-3">
                <motion.div layoutId="progress-container" className="relative h-2 w-16 overflow-hidden rounded-full bg-neutral-100 transition-colors sm:w-32 dark:bg-neutral-700">
                  <ProgressFill progress={data.progress} />
                </motion.div>
                <motion.span layoutId="progress-text" className="text-xs font-medium text-neutral-500 transition-colors sm:text-base dark:text-neutral-400">{data.progress}%</motion.span>
              </motion.div>
            ) : (
              <motion.button key="close-btn" type="button" aria-label="Collapse" initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.8 }} transition={{ duration: 0.15 }}
                onClick={(e) => { e.stopPropagation(); setIsOpen(false); }}
                className="cursor-pointer rounded-md border-2 border-neutral-100 bg-white p-1.5 text-black transition-colors dark:border-neutral-800 dark:bg-neutral-950 dark:text-white">
                <ChevronDown size={22} className="rotate-180" />
              </motion.button>
            )}
          </AnimatePresence>
        </div>

        {/* --- Collapsed sub-header --- */}
        <AnimatePresence mode="popLayout">
          {!isOpen && (
            <motion.div layout initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 5 }} transition={{ duration: 0.15 }} className="mt-3 flex items-center justify-between px-1">
              <div className="flex items-center gap-3 text-xs font-medium sm:gap-4 sm:text-sm">
                <div className="flex items-center gap-1 text-neutral-500 sm:gap-1.5 dark:text-neutral-400">
                  <motion.div layoutId="priority-icon" className="flex items-center"><HugeiconsIcon icon={Flag01Icon} size={18} color="currentColor" fill="currentColor" strokeWidth={1.5} /></motion.div>
                  <motion.span layoutId="priority-text">{data.priority}</motion.span>
                </div>
                <div className="flex items-center gap-1 text-neutral-500 sm:gap-1.5 dark:text-neutral-400">
                  <motion.div layoutId="status-icon" className="flex items-center"><BiSolidHourglassBottom className="h-4 w-4 text-neutral-400 sm:h-[18px] sm:w-[18px]" /></motion.div>
                  <motion.span layoutId="status-text">{data.status}</motion.span>
                </div>
              </div>
              <div className="flex -space-x-2">
                {data.chips.map((c) => (
                  <motion.span layoutId={`chip-${c.label}`} key={c.label} className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-neutral-200 bg-neutral-50 text-neutral-500 shadow-lg sm:h-8 sm:w-8 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-300">{c.icon}</motion.span>
                ))}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* --- Expanded content --- */}
        <AnimatePresence mode="popLayout">
          {isOpen && (
            <motion.div layout initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -20, transition: { duration: 0.1 } }} transition={{ ...Transition, delay: 0.05 }} className="mt-6 origin-top">
              <div className="mb-7 flex w-fit items-center gap-1.5 rounded-full border-[1.5px] border-neutral-200 bg-neutral-50/50 px-2 py-1 transition-colors sm:gap-2 sm:px-2.5 sm:py-1.5 dark:border-neutral-700 dark:bg-neutral-800/50">
                <IoIosCheckmarkCircleOutline size={22} className="text-neutral-300 dark:text-neutral-600" />
                <span className="text-sm font-semibold text-neutral-400 dark:text-neutral-500">{data.completedCount} of {data.totalCount}</span>
                <motion.div layoutId="progress-container" className="mx-1 h-2 w-20 rounded-full bg-neutral-100 transition-colors sm:w-28 dark:bg-neutral-700">
                  <ProgressFill progress={data.progress} />
                </motion.div>
                <motion.span layoutId="progress-text" className="text-sm font-semibold text-neutral-600 dark:text-neutral-200">{data.progress}%</motion.span>
              </div>

              {/* Tasks */}
              <div className="relative mb-8 ml-6 flex flex-col gap-5">
                <motion.div initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} className="absolute top-0 bottom-4 left-0 w-[1.7px] origin-top bg-neutral-300 transition-colors dark:bg-neutral-700" />
                {data.subtasks.length === 0 && !adding && <p className="relative pl-8 text-sm text-neutral-400">{data.empty || "Nothing here yet."}</p>}
                {data.subtasks.map((task, idx) => (
                  <motion.div key={task.id} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.1 + Math.min(idx, 10) * 0.03 }} className="group relative flex items-start pl-8">
                    <div className="absolute top-[-10px] left-0 h-[30px] w-4 rounded-bl-xl border-b-[1.7px] border-l-[1.7px] border-neutral-300 transition-colors sm:w-5 dark:border-neutral-700" />
                    <button type="button" role="checkbox" aria-checked={task.completed} aria-label={`${task.completed ? "Mark not done" : "Mark done"}: ${task.title}`} disabled={busyId === task.id}
                      onClick={() => onToggle?.(task)}
                      className={`mt-0.5 flex h-5 w-5 shrink-0 cursor-pointer items-center justify-center rounded-full border-[1.7px] transition-colors disabled:opacity-50 ${task.completed ? "border-neutral-600 bg-neutral-600 dark:border-neutral-200 dark:bg-neutral-200" : "border-neutral-300 bg-white hover:border-neutral-500 dark:border-neutral-600 dark:bg-transparent"}`}>
                      {task.completed && <Check size={12} className="text-white dark:text-black" strokeWidth={3} />}
                    </button>
                    <div className="ml-3 min-w-0 flex-1">
                      {task.href
                        ? <a href={task.href} className={`block text-base font-medium underline-offset-2 transition-colors hover:underline ${task.completed ? "text-neutral-400 dark:text-neutral-500" : "text-neutral-600 dark:text-neutral-200"}`}>{task.title}</a>
                        : <span className={`block text-base font-medium transition-colors ${task.completed ? "text-neutral-400 line-through dark:text-neutral-500" : "text-neutral-600 dark:text-neutral-200"}`}>{task.title}</span>}
                      {task.note && <span className="block truncate text-xs text-neutral-400 dark:text-neutral-500">{task.note}</span>}
                    </div>
                    {task.removable && <button type="button" aria-label={`Remove ${task.title}`} onClick={() => onRemove?.(task)} className="ml-2 cursor-pointer rounded p-0.5 text-neutral-300 opacity-0 transition-opacity group-hover:opacity-100 hover:text-neutral-600 focus:opacity-100 dark:text-neutral-600 dark:hover:text-neutral-300"><X size={15} /></button>}
                  </motion.div>
                ))}
                {adding && (
                  <motion.form initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} className="relative flex items-center gap-2 pl-8" onSubmit={(e) => { e.preventDefault(); submit(); }}>
                    <div className="absolute top-[-10px] left-0 h-[30px] w-4 rounded-bl-xl border-b-[1.7px] border-l-[1.7px] border-neutral-300 sm:w-5 dark:border-neutral-700" />
                    <span className="h-5 w-5 shrink-0 rounded-full border-[1.7px] border-dashed border-neutral-300 dark:border-neutral-600" />
                    <input ref={inputRef} name="task" autoComplete="off" value={draft} maxLength={120} onChange={(e) => setDraft(e.target.value)} onKeyDown={(e) => { if (e.key === "Escape") onAddingChange?.(false); }}
                      placeholder="e.g. Re-read chapter 4 notes…" aria-label="New task"
                      className="min-w-0 flex-1 rounded-md border-[1.5px] border-neutral-200 bg-transparent px-2 py-1 text-sm text-neutral-700 outline-none focus:border-neutral-400 dark:border-neutral-700 dark:text-neutral-200" />
                    <button type="submit" disabled={!draft.trim()} className="cursor-pointer rounded-md bg-neutral-800 px-2.5 py-1 text-sm font-semibold text-white disabled:opacity-40 dark:bg-neutral-200 dark:text-neutral-900">Add</button>
                  </motion.form>
                )}
                {data.more && <a href={data.more.href} className="relative pl-8 text-sm font-medium text-neutral-400 hover:text-neutral-600 dark:hover:text-neutral-300">{data.more.label}</a>}
              </div>

              {/* Priority & status */}
              <div className="mb-6 space-y-4">
                {[
                  { label: "Priority", val: data.priority, icon: <HugeiconsIcon icon={Flag01Icon} size={22} className="text-neutral-400" strokeWidth={1.5} />, tone: priorityTone[data.priority] || neutralTone, layoutId: "priority" },
                  { label: "Status", val: data.status, icon: <BiSolidHourglassBottom className="text-neutral-400" size={22} />, tone: statusTone[data.status] || neutralTone, layoutId: "status" },
                ].map((item) => (
                  <div key={item.label} className="flex items-center gap-4 px-1 font-medium sm:gap-8">
                    <div className="flex min-w-[80px] items-center gap-3 text-neutral-600 transition-colors sm:min-w-[100px] dark:text-neutral-200">
                      <motion.div layoutId={`${item.layoutId}-icon`} className="flex items-center">{item.icon}</motion.div>
                      {item.label}
                    </div>
                    <div className={`${item.tone[0]} flex items-center gap-2 rounded-lg px-3 py-1 text-sm font-bold opacity-85 transition-colors`}>
                      <motion.span layoutId={`${item.layoutId}-text`}>{item.val}</motion.span>
                      <span className={`${item.tone[1]} flex items-center justify-center rounded-sm p-px transition-colors`}><ChevronDown size={16} className={item.tone[2]} strokeWidth={2} /></span>
                    </div>
                  </div>
                ))}
              </div>

              {/* Quick actions */}
              <div className="flex flex-wrap gap-2">
                {data.chips.map((c) => {
                  const inner = <>
                    <motion.span layoutId={`chip-${c.label}`} className="flex h-7 w-7 items-center justify-center rounded-full bg-neutral-100 text-neutral-500 dark:bg-neutral-700 dark:text-neutral-200">{c.icon}</motion.span>
                    <span className="text-sm font-semibold text-neutral-500 transition-colors dark:text-neutral-200">{c.label}</span>
                  </>;
                  const cls = "flex cursor-pointer items-center gap-2 rounded-full border-[1.58px] border-neutral-200 py-1 pr-4 pl-1.5 shadow-sm transition-colors hover:bg-neutral-50 dark:border-neutral-700 dark:bg-neutral-800 dark:hover:bg-neutral-700";
                  return c.href ? <a key={c.label} href={c.href} className={cls}>{inner}</a> : <button key={c.label} type="button" onClick={c.onClick} className={cls}>{inner}</button>;
                })}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </LayoutGroup>
  );
};

export default TaskWidget;
