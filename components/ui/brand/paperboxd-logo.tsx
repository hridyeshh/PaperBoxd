import { cn } from "@/lib/utils";

/** Cover Wall logo: the paperboxd.svg mark + "Paperboxd" in Geist. Ink is currentColor. */
export function PaperboxdLogo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-[9px] whitespace-nowrap text-[17px] font-semibold tracking-[-0.035em]", className)}>
      <svg viewBox="46 35 198 135" aria-hidden="true" fillRule="evenodd" className="h-[22px] w-[30px] flex-none fill-current">
        <path d="M200.95,79.8c2.02-4.1,3.06-8.35,3.06-12.69,0-16.35-11.63-27.94-36.62-27.94h-55.68c-45.23,0-61.25,20.14-61.25,49.57s15.77,49.1,60.16,49.42v4.74c0,11.24,6.05,17.29,17.29,17.29h61.81c34.35,0,50-16.86,50-41.68,0-21.71-16.34-36.96-38.78-38.71ZM93.73,95.67c-8.87,0-15.42-6.15-15.42-14.66s6.55-14.61,15.42-14.61,15.4,6.15,15.4,14.61-6.55,14.66-15.4,14.66ZM196.79,132.77c-8.07,0-14.04-5.62-14.04-13.36s5.96-13.31,14.04-13.31,14.06,5.6,14.06,13.31-5.96,13.36-14.06,13.36Z" />
      </svg>
      Paperboxd
    </span>
  );
}
