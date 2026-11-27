import Link from "next/link";
import { Auth } from "@/components/ui/auth/auth-form-1";
import { AuthBookColumnsPanel } from "@/components/ui/auth/auth-book-columns";
import { PaperboxdLogo } from "@/components/ui/brand/paperboxd-logo";

/**
 * Sign in / create account (canvas project/Auth.dc.html): the wall on the left,
 * the form on paper. `?view=sign-up` opens on Create account; `?next=/b/…`
 * brings the reader back there afterwards (the sign-up gate sends both).
 */
export default async function AuthPage({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; next?: string }>;
}) {
  const { view, next } = await searchParams;
  return (
    <main className="fixed inset-0 flex overflow-hidden bg-background text-foreground">
      <AuthBookColumnsPanel className="hidden flex-[1_1_520px] md:block" />

      <div className="relative flex min-w-0 flex-[1_1_480px] flex-col overflow-x-hidden overflow-y-auto px-5 pt-[max(1.5rem,env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))] md:px-6 md:py-12">
        <div className="relative z-10 mx-auto w-full min-w-0 max-w-[400px] md:my-auto">
          <Link href="/" className="mb-8 inline-flex md:hidden">
            <PaperboxdLogo />
          </Link>
          <Auth initialView={view === "sign-up" ? "sign-up" : undefined} next={next} />
        </div>
      </div>
    </main>
  );
}
