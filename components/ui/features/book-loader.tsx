"use client"

import type { CSSProperties } from "react"
import { cn } from "@/lib/utils"

// Cover Wall loader, "shelf fill": three empty cover slots each take a cover,
// then clear. They are the landing page's pick-three slots, so a wait looks
// like the product. Colours are <Cover>'s typeset-fallback palette.
const BOOKS = [
  ["#4A3B5C", "Piranesi"],
  ["#7A5A3A", "Stoner"],
  ["#34506B", "Circe"],
] as const

const SLOT_WIDTH = { sm: 30, md: 44, lg: 56 } as const

export interface BookLoaderProps {
  loadingText?: string
  size?: keyof typeof SLOT_WIDTH
  // kept for drop-in TetrisLoading compatibility — not used
  speed?: string
  showLoadingText?: boolean
  /** Still, empty slots: an idle state (e.g. search before typing), not a wait. */
  idle?: boolean
  className?: string
}

export default function BookLoader({
  loadingText,
  size = "md",
  showLoadingText,
  idle,
  className,
}: BookLoaderProps) {
  const showText = !!loadingText && showLoadingText !== false

  return (
    <div role={idle ? undefined : "status"} className={cn("flex flex-col items-center gap-4", className)}>
      <span className="cw-fill" style={{ "--w": `${SLOT_WIDTH[size]}px` } as CSSProperties} aria-hidden>
        {BOOKS.map(([bg, title]) => (
          <span key={title} className="cw-fill-slot">
            {!idle && (
              <span className="cw-fill-cv" style={{ background: bg }}>
                {size !== "sm" && title}
              </span>
            )}
          </span>
        ))}
      </span>
      {showText ? <p className="cw-label">{loadingText}</p> : !idle && <span className="sr-only">Loading</span>}
    </div>
  )
}
