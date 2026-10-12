"use client";

import { Auth } from "@/components/ui/auth/auth-form-1";
import { AuthBookColumnsPanel } from "@/components/ui/auth/auth-book-columns";
import { Pinyon_Script } from "next/font/google";
import { cn } from "@/lib/utils";

const pinyonScript = Pinyon_Script({ weight: "400", subsets: ["latin"], display: "swap" });

export default function AuthPage() {
  return (
    <main className="fixed inset-0 flex overflow-hidden" style={{ background: "#0a0a0a" }}>
      {/* Desktop: left book-cover mosaic — same corridor as onboarding */}
      <AuthBookColumnsPanel
        className="relative hidden w-[54%] flex-shrink-0 overflow-hidden md:block"
        showWordmark
        wordmarkClassName={cn("text-[2.6rem] leading-none text-white", pinyonScript.className)}
        taglineClassName="mt-1 text-[10px] font-medium uppercase tracking-[0.22em] text-white/40"
      />

      {/* Form panel */}
      <div className="relative flex min-w-0 flex-1 flex-col overflow-x-hidden overflow-y-auto px-5 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] md:px-6 md:pt-12 md:pb-12">
        <div className="relative z-10 mx-auto w-full min-w-0 max-w-[420px] md:my-auto">
          <div className="mb-6 select-none text-center md:hidden">
            <p className={cn("text-[2rem] leading-none text-white", pinyonScript.className)}>
              PaperBoxd
            </p>
            <p className="mt-1.5 text-[10px] font-medium uppercase tracking-[0.22em] text-white/40">
              Your reading universe
            </p>
          </div>

          <Auth />
        </div>
      </div>
    </main>
  );
}
