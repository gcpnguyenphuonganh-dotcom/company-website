"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { ChevronLeft, ChevronRight, MapPin } from "lucide-react";
import {
  GLOBAL_LOCATIONS,
  GROUPS,
  getMapUrl,
  toTelHref,
  type CompanyLocation,
  type CountryKey,
  type Office,
  type Region,
} from "./globalLocations";

/* Country → ISO code for the round flag next to the company name */
const FLAG_CODE: Record<CountryKey, string> = {
  japan: "jp",
  usa: "us",
  hungary: "hu",
  thailand: "th",
  china: "cn",
  india: "in",
  vietnam: "vn",
  korea: "kr",
  indonesia: "id",
};

/**
 * GlobalPresence – section 10, placed after GroupMessage (section 9).
 * Layout:
 *  - Header: label line + title + description (left), counter + prev/next (right)
 *  - Each slide = one group (Domestic / Global / Affiliated) with a heading
 *    underlined by a dark rule, then a single-column list of companies.
 *  - Company: round flag + bold name, offices indented underneath
 *    (office name in brand blue, address with pin → Google Maps, TEL / FAX).
 *  - Max OFFICES_PER_SLIDE offices per slide; a company is never split.
 *  - Auto-slides every 5s, pauses on hover / touch / focus, swipeable on mobile.
 *
 * i18n keys: about.global.* (label, title, desc, prev, next, map, tel, fax, groups.<region>)
 */
const AUTOPLAY_MS = 5000;
const OFFICES_PER_SLIDE = 6;

/* Indent of the company blocks relative to the group heading – adjust here */
const LIST_INDENT = "pl-6 sm:pl-10 lg:pl-12";

type Slide = { region: Region; title: string; companies: CompanyLocation[] };

/* Split companies into slides by office count, never splitting a company */
function paginate(companies: CompanyLocation[], perSlide: number) {
  const out: CompanyLocation[][] = [];
  let cur: CompanyLocation[] = [];
  let count = 0;
  for (const c of companies) {
    const n = c.offices.length;
    if (cur.length > 0 && count + n > perSlide) {
      out.push(cur);
      cur = [];
      count = 0;
    }
    cur.push(c);
    count += n;
  }
  if (cur.length) out.push(cur);
  return out;
}

export default function GlobalPresence() {
  const { t } = useTranslation("common");

  const slides = useMemo<Slide[]>(
    () =>
      GROUPS.flatMap((g) =>
        paginate(
          GLOBAL_LOCATIONS.filter((c) => c.region === g.region),
          OFFICES_PER_SLIDE
        ).map((companies) => ({ region: g.region, title: g.title, companies }))
      ),
    []
  );

  /* Slider state */
  const [page, setPage] = useState(0);
  const [paused, setPaused] = useState(false);
  const total = slides.length;

  const go = (dir: 1 | -1) => setPage((p) => (p + dir + total) % total);

  /* Autoplay */
  useEffect(() => {
    if (paused || total < 2) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => setPage((p) => (p + 1) % total), AUTOPLAY_MS);
    return () => clearInterval(id);
  }, [paused, total, page]); // `page` resets the timer after manual navigation

  /* Slider height follows the current slide so the dots sit right under the list */
  const slideRefs = useRef<(HTMLDivElement | null)[]>([]);
  const [height, setHeight] = useState<number | undefined>(undefined);
  useEffect(() => {
    const el = slideRefs.current[page];
    if (!el) return;
    const update = () => setHeight(el.offsetHeight);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [page]);

  /* Swipe (mobile) */
  const startX = useRef<number | null>(null);
  const onTouchStart = (e: React.TouchEvent) => {
    startX.current = e.touches[0].clientX;
    setPaused(true);
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    if (startX.current !== null) {
      const dx = e.changedTouches[0].clientX - startX.current;
      if (Math.abs(dx) > 50) go(dx < 0 ? 1 : -1);
    }
    startX.current = null;
    setPaused(false);
  };

  return (
    <section id="global-presence" className="bg-white py-16 lg:py-24 scroll-mt-20">
      <div style={{ maxWidth: 1280, margin: "0 auto", padding: "0 clamp(1rem, 6vw, 6rem)" }}>
        {/* ── Header ── */}
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-6 mb-10">
          <div className="max-w-2xl">
            <div className="flex items-center gap-2 mb-3">
              <span className="w-8 h-px bg-[#013478]" />
              <span className="text-[11px] font-bold tracking-[0.2em] uppercase text-[#013478]">
                {t("about.global.label", "Global Presence")}
              </span>
            </div>
            <h2 className="text-[28px] sm:text-3xl lg:text-4xl font-black text-[#020C1a] leading-tight mb-3">
              {t("about.global.title")}
            </h2>
            <p className="text-sm text-slate-500 leading-relaxed">
              {t("about.global.desc")}{" "}
              <a
                href="https://www.diaelec-hd.co.jp/en/about/base/"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-[#013478] hover:underline underline-offset-2 whitespace-nowrap"
              >
                {t("about.global.details", "Click here for details")} &rarr;
              </a>
            </p>
          </div>

          {total > 1 && (
            <div className="flex items-center gap-3 shrink-0">
              <span className="text-xs font-semibold text-slate-400 tabular-nums">
                {String(page + 1).padStart(2, "0")} / {String(total).padStart(2, "0")}
              </span>
              <NavButton dir="prev" onClick={() => go(-1)} label={t("about.global.prev")} />
              <NavButton dir="next" onClick={() => go(1)} label={t("about.global.next")} />
            </div>
          )}
        </div>

        {/* ── Slider ── */}
        <div
          className="overflow-hidden transition-[height] duration-700 ease-in-out"
          style={{ height }}
          onMouseEnter={() => setPaused(true)}
          onMouseLeave={() => setPaused(false)}
          onFocusCapture={() => setPaused(true)}
          onBlurCapture={() => setPaused(false)}
          onTouchStart={onTouchStart}
          onTouchEnd={onTouchEnd}
        >
          <div
            className="flex items-start transition-transform duration-700 ease-in-out"
            style={{ transform: `translateX(-${page * 100}%)` }}
          >
            {slides.map((s, si) => (
              <div
                key={si}
                ref={(el) => {
                  slideRefs.current[si] = el;
                }}
                aria-hidden={si !== page}
                className="w-full shrink-0"
              >
                {/* Group heading with dark rule */}
                <h3 className="text-base lg:text-lg font-extrabold text-[#020C1a] pb-3 border-b-2 border-[#020C1a]">
                  {t(`about.global.groups.${s.region}`, s.title)}
                </h3>

                <div className={LIST_INDENT}>
                  {s.companies.map((c) => (
                    <CompanyItem key={c.id} company={c} tabbable={si === page} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* ── Dots ── */}
        {total > 1 && (
          <div className="flex justify-center gap-2 mt-4">
            {slides.map((_, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setPage(i)}
                aria-label={`${i + 1} / ${total}`}
                className={`h-1.5 rounded-full transition-all duration-300 ${
                  i === page ? "w-7 bg-[#013478]" : "w-1.5 bg-slate-300 hover:bg-slate-400"
                }`}
              />
            ))}
          </div>
        )}
      </div>
    </section>
  );
}

/* ── One company (flag + name, offices indented underneath) ── */
function CompanyItem({ company: c, tabbable }: { company: CompanyLocation; tabbable: boolean }) {
  const { t } = useTranslation("common");
  return (
    <article className="py-6 border-b border-slate-200 last:border-b-0">
      <div className="flex items-center gap-3">
        <FlagIcon code={FLAG_CODE[c.country]} />
        <h4 className="text-[15px] font-extrabold text-[#020C1a] leading-snug">{c.company}</h4>
      </div>

      {/* offices aligned with the company name (flag 20px + gap 12px) */}
      <div className="pl-[32px] mt-3 flex flex-col gap-4">
        {c.offices.map((o, i) => (
          <OfficeItem key={i} office={o} tabbable={tabbable} />
        ))}

        {/* URL – only for companies that have a website */}
        {c.website && (
          <p className="text-[13px] text-slate-600 -mt-3.5">
            <span className="text-[11px] font-semibold text-slate-400 mr-1.5">
              {t("about.global.url", "URL")}
            </span>
            <a
              href={c.website}
              target="_blank"
              rel="noopener noreferrer"
              tabIndex={tabbable ? 0 : -1}
              className="hover:text-[#013478] hover:underline underline-offset-2 break-all"
            >
              {c.website}
            </a>
          </p>
        )}
      </div>
    </article>
  );
}

function OfficeItem({ office: o, tabbable }: { office: Office; tabbable: boolean }) {
  const { t } = useTranslation("common");
  const tab = tabbable ? 0 : -1;
  return (
    <div>
      {o.name && <h5 className="text-[13px] font-bold text-[#013478] mb-1">{o.name}</h5>}

      <a
        href={getMapUrl(o)}
        target="_blank"
        rel="noopener noreferrer"
        tabIndex={tab}
        title={t("about.global.map")}
        className="inline-flex items-start gap-1.5 text-[13px] text-slate-600 leading-relaxed hover:text-[#013478] hover:underline underline-offset-2"
      >
        <MapPin className="w-3.5 h-3.5 mt-[3px] shrink-0 text-[#013478]" aria-hidden="true" />
        <span>{o.address}</span>
      </a>

      {(o.tel || o.fax) && (
        <p className="text-[13px] text-slate-600 mt-0.5 flex flex-wrap gap-x-5 gap-y-0.5 tabular-nums">
          {o.tel && (
            <span>
              <span className="text-[11px] font-semibold text-slate-400 mr-1.5">
                {t("about.global.tel", "TEL")}
              </span>
              <a href={toTelHref(o.tel)} tabIndex={tab} className="hover:text-[#013478]">
                {o.tel}
              </a>
            </span>
          )}
          {o.fax && (
            <span>
              <span className="text-[11px] font-semibold text-slate-400 mr-1.5">
                {t("about.global.fax", "FAX")}
              </span>
              {o.fax}
            </span>
          )}
        </p>
      )}
    </div>
  );
}

/* Rectangular country flag (flag-icons, 4x3) */
function FlagIcon({ code }: { code: string }) {
  return (
    <img
      src={`https://cdn.jsdelivr.net/npm/flag-icons@7.2.3/flags/4x3/${code}.svg`}
      alt=""
      aria-hidden="true"
      loading="lazy"
      className="block w-5 h-[15px] rounded-[2px] object-cover shrink-0 ring-1 ring-slate-200"
    />
  );
}

function NavButton({ dir, onClick, label }: { dir: "prev" | "next"; onClick: () => void; label: string }) {
  const Icon = dir === "prev" ? ChevronLeft : ChevronRight;
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="w-10 h-10 rounded-full border border-slate-200 bg-white flex items-center justify-center text-[#020C1a] transition-all hover:bg-[#020c1a] hover:text-white hover:border-[#020c1a]"
    >
      <Icon className="w-5 h-5" />
    </button>
  );
}