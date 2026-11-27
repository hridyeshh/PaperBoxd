"use client";

import { Suspense, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/components/providers/auth-provider";
import { Header } from "@/components/ui/layout/header-with-search";
import { HomeLayoutHeader } from "@/components/ui/layout/home-layout-header";
import { Inbox } from "@/components/ui/messages/inbox";
import { useIsMobile } from "@/hooks/use-media-query";

export default function InboxPage() {
  const { isAuthenticated, isLoading } = useAuth();
  const router = useRouter();
  const isMobile = useIsMobile();

  useEffect(() => {
    if (!isLoading && !isAuthenticated) router.replace("/auth");
  }, [isLoading, isAuthenticated, router]);

  if (!isAuthenticated) return null;

  return (
    <div className="min-h-screen bg-background">
      {isMobile ? <Header minimalMobile /> : <HomeLayoutHeader />}
      <main className="pt-16">
        {/* useSearchParams (?c=, ?to=) needs a Suspense boundary. */}
        <Suspense fallback={null}>
          <Inbox />
        </Suspense>
      </main>
    </div>
  );
}
