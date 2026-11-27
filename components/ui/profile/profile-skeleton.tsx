/**
 * The profile while it loads: the header (avatar, name, stats, chips) beside
 * the Top 4, then the tab bar and a cover grid, so nothing jumps when the
 * real page lands.
 */
export function ProfileSkeleton() {
  return (
    <div className="cw-wrap pb-24" aria-busy="true" aria-label="Loading profile">
      <section className="cw-phead">
        <div className="flex flex-col gap-[18px]">
          <span className="cw-sk size-24 rounded-full" />
          <span className="cw-sk h-12 w-[min(380px,80%)] rounded-lg" />
          <span className="cw-sk h-5 w-40 rounded" />
          <span className="cw-sk h-5 w-[min(420px,90%)] rounded" />
          <div className="flex gap-2">
            <span className="cw-sk h-10 w-36 rounded-full" />
            <span className="cw-sk h-10 w-44 rounded-full" />
            <span className="cw-sk h-10 w-28 rounded-full" />
          </div>
        </div>
        <div className="flex flex-col gap-3.5">
          <span className="cw-sk h-4 w-48 rounded" />
          <div className="grid grid-cols-4 gap-3 sm:gap-4">
            {[0, 1, 2, 3].map((i) => (
              <span key={i} className="cw-sk aspect-[2/3] rounded-[3px]" />
            ))}
          </div>
        </div>
      </section>
      <div className="mt-10 flex gap-7 border-b border-border pb-4">
        {[72, 48, 52, 44, 72].map((w, i) => (
          <span key={i} className="cw-sk h-4 rounded" style={{ width: w }} />
        ))}
      </div>
      <div className="cw-grid-covers mt-9">
        {Array.from({ length: 12 }, (_, i) => (
          <span key={i} className="cw-sk aspect-[2/3] rounded-[3px]" />
        ))}
      </div>
    </div>
  );
}
