"use client";

// The profile's level chip: a conic XP ring + "Level N · X XP". Tapping it
// opens the level card (progress, how XP is earned) and, from there, the full
// level table. Every number comes from the leaderboard stats the page loads.

import * as React from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/primitives/popover";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/primitives/dialog";
import { cn } from "@/lib/utils";

// Mirrors CalculateLevel in internal/service/xp_service.go
export function xpAtLevelStart(level: number): number {
  if (level >= 31) return 12000 + (level - 31) * 500;
  if (level >= 26) return 8000 + (level - 26) * 800;
  if (level >= 21) return 5000 + (level - 21) * 600;
  if (level >= 16) return 3000 + (level - 16) * 400;
  if (level >= 11) return 1500 + (level - 11) * 300;
  if (level >= 6) return 500 + (level - 6) * 200;
  return (level - 1) * 100;
}

export function getLevelName(level: number): string {
  if (level >= 31) return "Living Library";
  if (level >= 26) return "Legendary Curator";
  if (level >= 21) return "Grand Archivist";
  if (level >= 16) return "Literary Scholar";
  if (level >= 11) return "Bibliophile";
  if (level >= 6) return "Avid Reader";
  return "Beginner Reader";
}

// All levels 1–35 shown in the dialog
const ALL_LEVELS = Array.from({ length: 35 }, (_, i) => ({
  level: i + 1,
  name: getLevelName(i + 1),
  xpRequired: xpAtLevelStart(i + 1),
}));

const XP_ACTIONS = [
  { label: "Finish a book", xp: 25 },
  { label: "Write a diary entry", xp: 20 },
  { label: "Create a list", xp: 15 },
  { label: "Log reading progress", xp: 5 },
  { label: "Daily open", xp: 3 },
  { label: "Add to TBR", xp: 2 },
  { label: "7-day streak bonus", xp: 50 },
  { label: "30-day streak bonus", xp: 200 },
];

function LevelsDialog({ open, onClose, currentLevel, totalXp }: {
  open: boolean;
  onClose: () => void;
  currentLevel: number;
  totalXp: number;
}) {
  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent className="max-w-sm max-h-[85vh] flex flex-col">
        <DialogHeader>
          <DialogTitle>Level progression</DialogTitle>
          <DialogDescription>XP required to reach each level.</DialogDescription>
        </DialogHeader>
        <div className="mt-1 flex-1 space-y-1 overflow-y-auto pr-1">
          {ALL_LEVELS.map((l, idx) => {
            const isCurrent = l.level === currentLevel;
            const isUnlocked = l.level < currentLevel;
            const isNext = l.level === currentLevel + 1;
            const showTierLabel = idx === 0 || ALL_LEVELS[idx - 1].name !== l.name;
            return (
              <React.Fragment key={l.level}>
                {showTierLabel && <div className="cw-label px-1 pt-3 pb-1">{l.name}</div>}
                <div
                  className={cn(
                    "flex items-center gap-3 rounded-xl px-3 py-2",
                    isCurrent ? "bg-foreground text-background" : isNext ? "bg-secondary" : !isUnlocked && "opacity-50",
                  )}
                >
                  <span
                    className={cn(
                      "cw-num grid size-7 shrink-0 place-items-center rounded-full text-[13px] font-semibold",
                      isCurrent ? "bg-background text-foreground" : "bg-surface-3",
                    )}
                  >
                    {l.level}
                  </span>
                  <span className={cn("cw-num flex-1 text-[12px]", isCurrent ? "text-background/70" : "text-muted-foreground")}>
                    {l.xpRequired.toLocaleString()} XP
                  </span>
                  {isCurrent && <span className="cw-label !text-background/70">Current</span>}
                  {isNext && <span className="cw-num text-[12px] text-muted-foreground">{(l.xpRequired - totalXp).toLocaleString()} to go</span>}
                  {isUnlocked && <span className="text-[12px] text-muted-foreground">✓</span>}
                </div>
              </React.Fragment>
            );
          })}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function LevelChip({
  level,
  levelName,
  totalXp,
  xpPct,
  xpToNext,
  nextLevelName,
}: {
  level: number;
  levelName: string;
  totalXp: number;
  xpPct: number;
  xpToNext: number;
  nextLevelName: string;
}) {
  const [showLevels, setShowLevels] = React.useState(false);
  const pct = Math.max(0, Math.min(100, xpPct));

  return (
    <>
      <Popover>
        <PopoverTrigger className="cw-lvl" aria-label={`Level ${level}, ${totalXp.toLocaleString()} XP. Show level progress`}>
          <span className="cw-ring" style={{ "--p": `${pct}%` } as React.CSSProperties}>
            <span>{level}</span>
          </span>
          Level {level} · <span className="cw-num">{totalXp.toLocaleString()}</span> XP
        </PopoverTrigger>
        <PopoverContent
          align="start"
          sideOffset={10}
          className="cw-xp flex w-[min(340px,calc(100vw-32px))] flex-col gap-3 rounded-[20px] border-0 bg-card p-5 shadow-[var(--shadow-pop)]"
        >
          <div className="flex items-baseline justify-between gap-3">
            <b className="cw-h3">{levelName}</b>
            <span className="cw-num text-[13px] text-muted-foreground">
              {xpToNext > 0 ? `${xpToNext.toLocaleString()} XP to ${nextLevelName}` : `Level ${level}`}
            </span>
          </div>
          <div className="cw-bar">
            <i style={{ width: `${pct}%` }} />
          </div>
          <span className="cw-label mt-1">How to earn XP</span>
          <ul>
            {XP_ACTIONS.map((a) => (
              <li key={a.label}>
                <span>{a.label}</span>
                <span className="cw-num text-muted-foreground">+{a.xp}</span>
              </li>
            ))}
          </ul>
          <button type="button" className="cw-link self-start" onClick={() => setShowLevels(true)}>
            All levels
          </button>
        </PopoverContent>
      </Popover>
      <LevelsDialog open={showLevels} onClose={() => setShowLevels(false)} currentLevel={level} totalXp={totalXp} />
    </>
  );
}
