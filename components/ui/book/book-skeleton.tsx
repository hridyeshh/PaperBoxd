/**
 * The book page while it loads: the same hero grid with a neutral band, a
 * cover slot, title bars and the shelf control, then a shelf. Nothing moves
 * when the real page lands.
 */
export function BookPageSkeleton() {
  return (
    <div className="cw-wrap" aria-busy="true" aria-label="Loading book">
      <div className="cw-bk-hero">
        <div className="cw-bk-band" />
        <span className="cw-bk-crumb cw-sk h-4 w-14 rounded" />
        <div className="cw-bk-cover">
          <span className="pb-cover cw-sk !shadow-none" />
        </div>
        <div className="cw-bk-title">
          <span className="cw-sk h-3 w-28 rounded" />
          <span className="cw-sk h-12 w-[min(520px,90%)] rounded-lg" />
          <span className="cw-sk h-4 w-[min(360px,70%)] rounded" />
        </div>
        <div className="cw-bk-actions">
          <span className="cw-sk h-12 w-[400px] max-w-full rounded-full" />
          <span className="cw-sk h-11 w-64 max-w-full rounded-full" />
        </div>
      </div>
      <div className="flex gap-6 overflow-hidden pt-16 pb-24">
        {Array.from({ length: 7 }, (_, i) => (
          <span key={i} className="cw-sk aspect-[2/3] w-[112px] shrink-0 rounded-[3px] md:w-[150px]" />
        ))}
      </div>
    </div>
  );
}
