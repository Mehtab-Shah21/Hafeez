import { useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { EMIRATES, type EmirateKey, type Locale } from '@app/shared';
import { EMIRATE_PHOTOS } from '@/config/emirates';
import { Container } from '@/components/primitives';
import { usePrefersReducedMotion } from '@/lib/motion';
import { subscribeFrame } from '@/lib/raf';
import { cn } from '@/lib/utils';

/*
 * Content panels of the home-page delivery journey. They scroll over the fixed 3D world
 * (journey3d) and each one is a scroll anchor: [data-stage] marks the stage the 3D story plays
 * while that panel passes the middle of the screen (see journey3d/World readStage).
 * Every panel also carries [data-stop] + [data-stop-label] so the RouteRail can list it.
 */

export type Place = EmirateKey | 'al-ain' | 'liwa';

export function usePlaceName(place: Place, lang: Locale) {
  const { t } = useTranslation();
  if (place === 'al-ain') return { name: t('journey.alAin'), ar: t('journey.alAinAr') };
  if (place === 'liwa') return { name: t('journey.liwa'), ar: t('journey.liwaAr') };
  const e = EMIRATES.find((x) => x.key === place);
  return { name: e?.[lang] ?? place, ar: e?.ar ?? '' };
}

/** Slim frosted card: the 3D world stays visible around and through it. */
const GLASS = 'pointer-events-auto rounded-4xl border border-white/70 bg-white/85 shadow-lift backdrop-blur-xl supports-[backdrop-filter]:bg-white/75';

/** Stop header: numbered route badge, place name (+ Arabic in EN) and, if configured, a photo thumb. */
function StopHeader({ n, place, lang, tone = 'light' }: { n: number; place: Place; lang: Locale; tone?: 'light' | 'dark' }) {
  const { t } = useTranslation();
  const { name, ar } = usePlaceName(place, lang);
  const photo = EMIRATE_PHOTOS[place];
  return (
    <div className="flex items-center gap-3">
      <span className="grid size-10 shrink-0 place-items-center rounded-full bg-yellow font-display text-lg text-navy shadow-[0_0_0_4px_rgb(255_198_43/0.25)]">
        <bdi>{n}</bdi>
      </span>
      <p className="min-w-0 flex-1 leading-tight">
        <span className={cn('block text-xs font-semibold uppercase tracking-[0.14em]', tone === 'light' ? 'text-blue' : 'text-yellow')}>
          {t('journey.stop')} <bdi>{n}</bdi>
        </span>
        <span className={cn('block font-semibold', tone === 'light' ? 'text-navy' : 'text-white')}>
          {name}
          {lang === 'en' && ar && (
            <span lang="ar" className={cn('ms-2 text-sm font-normal', tone === 'light' ? 'text-steel' : 'text-offwhite/70')}>
              {ar}
            </span>
          )}
        </span>
      </p>
      {photo && <img src={photo.src} alt={photo.alt} title={photo.credit} loading="lazy" decoding="async" className="size-12 shrink-0 rounded-2xl object-cover" />}
    </div>
  );
}

const TITLE = 'mt-5 font-display text-[clamp(1.75rem,1.35rem+1.3vw,2.5rem)] uppercase leading-none rtl:font-bold rtl:normal-case';

/** One scroll stage of the journey with a content card on one side of the screen. */
export function Stop({
  stage,
  n,
  place,
  side,
  title,
  lang,
  children,
}: {
  stage: number;
  n: number;
  place: Place;
  side: 'start' | 'end';
  title: string;
  lang: Locale;
  children: ReactNode;
}) {
  const { name } = usePlaceName(place, lang);
  const id = `stop-${n}`;
  return (
    <section data-stage={stage} data-stop={n} data-stop-label={name} data-stop-side={side} aria-labelledby={id} className="relative flex min-h-[110svh] items-center py-16">
      <Container className={cn('flex', side === 'end' && 'lg:justify-end')}>
        <article className={cn(GLASS, 'w-full max-w-[30rem] p-6 md:p-7')}>
          <StopHeader n={n} place={place} lang={lang} />
          <h2 id={id} className={cn(TITLE, 'text-navy')}>
            {title}
          </h2>
          {children}
        </article>
      </Container>
    </section>
  );
}

/** A stop the truck drives through without a content card: a short anchor with a place chip. */
export function PassBy({ stage, n, place, side, lang }: { stage: number; n: number; place: Place; side: 'start' | 'end'; lang: Locale }) {
  const { t } = useTranslation();
  const { name, ar } = usePlaceName(place, lang);
  return (
    <div data-stage={stage} data-stop={n} data-stop-label={name} data-stop-side={side} className="relative flex min-h-[70svh] items-center">
      <Container className={cn('flex', side === 'end' && 'lg:justify-end')}>
        <p className="inline-flex items-center gap-3 rounded-full border border-white/20 bg-navy/75 py-2 pe-5 ps-2 text-sm text-white shadow-lift backdrop-blur-md">
          <span className="grid size-8 place-items-center rounded-full bg-yellow font-display text-navy">
            <bdi>{n}</bdi>
          </span>
          <span className="text-offwhite/70">{t('journey.passing')}</span>
          <span className="font-semibold">{name}</span>
          {lang === 'en' && ar && (
            <span lang="ar" className="text-offwhite/60">
              {ar}
            </span>
          )}
        </p>
      </Container>
    </div>
  );
}

/** Stage 0 runway under the hero: the port crane sequence plays while this scrolls by. */
export function PortRunway() {
  const { t } = useTranslation();
  return (
    <div data-stop={0} data-stop-label={t('journey.port')} data-stop-side="start" className="relative flex min-h-[85svh] items-end pb-20">
      <Container>
        <p className={cn(GLASS, 'inline-flex max-w-md items-start gap-3 p-4 pe-6')}>
          <span className="mt-1.5 size-2.5 shrink-0 animate-pulse rounded-full bg-yellow motion-reduce:animate-none" aria-hidden="true" />
          <span>
            <span className="block text-sm font-semibold text-navy">{t('journey.start')}</span>
            <span className="mt-0.5 block text-sm text-steel">{t('journey.startBody')}</span>
          </span>
        </p>
      </Container>
    </div>
  );
}

export function HubPanel({ stage, n, lang }: { stage: number; n: number; lang: Locale }) {
  const { t } = useTranslation();
  const { name } = usePlaceName('fujairah', lang);
  return (
    <section data-stage={stage} data-stop={n} data-stop-label={name} data-stop-side="start" aria-labelledby="hub-title" className="relative flex min-h-[135svh] items-start pt-[22svh]">
      <Container>
        <article className="pointer-events-auto max-w-[26rem] rounded-4xl border border-white/10 bg-navy/85 p-6 text-white shadow-lift backdrop-blur-xl md:p-7">
          <StopHeader n={n} place="fujairah" lang={lang} tone="dark" />
          <h2 id="hub-title" className={TITLE}>
            {t('journey.hubTitle')}
          </h2>
          <p className="mt-3 text-offwhite/80">{t('journey.hubBody')}</p>
        </article>
      </Container>
    </section>
  );
}

export function DestinationPanel({ stage, n, cta }: { stage: number; n: number; cta: ReactNode }) {
  const { t } = useTranslation();
  return (
    <section data-stage={stage} data-stop={n} data-stop-label={t('journey.delivered')} data-stop-side="start" aria-labelledby="dest-title" className="relative flex min-h-[125svh] items-end pb-[12svh]">
      <Container>
        <article className="pointer-events-auto max-w-lg rounded-4xl bg-yellow p-6 text-navy shadow-lift md:p-9">
          <p className="inline-flex items-center gap-2 rounded-full bg-navy px-3 py-1 text-sm font-semibold text-white">
            <span className="size-2 rounded-full bg-[#3BD671]" aria-hidden="true" />
            {t('journey.delivered')}
          </p>
          <h2 id="dest-title" className="mt-4 font-display text-display-md uppercase rtl:font-bold rtl:normal-case">
            {t('journey.destTitle')}
          </h2>
          <p className="mt-3 max-w-prose text-navy/80">{t('journey.destBody')}</p>
          <div className="mt-6 flex flex-wrap gap-3">{cta}</div>
        </article>
      </Container>
    </section>
  );
}

interface RailStop {
  n: number;
  label: string;
  side: 'start' | 'end';
  el: HTMLElement;
}

/**
 * Route progress for the journey: a row of stop dots joined by a line that fills as the truck
 * drives. Fixed at the bottom on desktop, under the navbar on phones. Hidden over the hero and
 * after the last stop. Reads layout once per frame through the shared rAF loop and only sets
 * state when the active stop, fill or visibility actually changes.
 */
export function RouteRail() {
  const { t } = useTranslation();
  const reduced = usePrefersReducedMotion();
  const [stops, setStops] = useState<RailStop[]>([]);
  const [view, setView] = useState({ active: 0, fill: 0, shown: false });

  useEffect(() => {
    const list = Array.from(document.querySelectorAll<HTMLElement>('[data-stop]')).map((el) => ({
      n: Number(el.dataset.stop),
      label: el.dataset.stopLabel ?? '',
      side: el.dataset.stopSide === 'end' ? ('end' as const) : ('start' as const),
      el,
    }));
    setStops(list);
    if (list.length < 2) return;
    let last = '';
    return subscribeFrame(() => {
      const vh = window.innerHeight;
      const line = vh * 0.55;
      let active = 0;
      let progress = 0;
      list.forEach((s, i) => {
        const r = s.el.getBoundingClientRect();
        if (r.top <= line) {
          active = i;
          progress = i + Math.min(1, (line - r.top) / Math.max(1, r.height));
        }
      });
      const first = list[1]?.el.getBoundingClientRect();
      const end = list[list.length - 1]?.el.getBoundingClientRect();
      const shown = !!first && !!end && first.top < vh * 1.05 && end.bottom > vh * 0.45;
      const fill = Math.round((Math.min(progress, list.length - 1) / (list.length - 1)) * 200) / 2;
      const key = `${active}|${fill}|${shown}`;
      if (key === last) return;
      last = key;
      setView({ active, fill, shown });
    });
  }, []);

  if (stops.length < 2) return null;
  const { active, fill, shown } = view;
  const go = (s: RailStop) => s.el.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: s.n === 0 ? 'end' : 'center' });
  const current = stops[active];
  // Sit on the side away from the active card so the rail never covers it (lg+, where cards alternate).
  const away = current?.side === 'end' ? 'lg:justify-start' : 'lg:justify-end';

  return (
    <nav
      aria-label={t('journey.label')}
      aria-hidden={!shown}
      className={cn(
        'pointer-events-none fixed inset-x-0 top-[4.75rem] z-30 mx-auto flex max-w-[1280px] justify-center px-4 transition-[opacity,transform] duration-500 ease-out-quart md:bottom-6 md:top-auto lg:px-8',
        away,
        shown ? 'translate-y-0 opacity-100' : '-translate-y-2 opacity-0 md:translate-y-3',
      )}
    >
      <div className={cn('flex max-w-full items-center gap-3 rounded-full border border-white/15 bg-navy/80 py-2 pe-4 ps-4 sm:gap-4 sm:pe-5 text-white shadow-lift backdrop-blur-xl', shown && 'pointer-events-auto')}>
        <p className="w-[5.5rem] text-sm leading-tight sm:w-[7.5rem]">
          <span className="block text-[11px] uppercase tracking-[0.14em] text-offwhite/60">
            <bdi>{current?.n}</bdi> / <bdi>{stops[stops.length - 1]?.n}</bdi>
          </span>
          <span className="block truncate font-semibold">{current?.label}</span>
        </p>
        <ol className="relative flex items-center sm:gap-1.5">
          <span className="absolute inset-x-2 top-1/2 h-px -translate-y-1/2 bg-white/25" aria-hidden="true" />
          <span className="absolute inset-x-2 top-1/2 h-0.5 -translate-y-1/2" aria-hidden="true">
            <span
              className="block h-full origin-left bg-yellow transition-transform duration-300 ease-out-quart rtl:origin-right"
              style={{ transform: `scaleX(${fill / 100})` }}
            />
          </span>
          {stops.map((s, i) => (
            <li key={`${s.n}-${s.label}`} className="relative">
              <button
                type="button"
                onClick={() => go(s)}
                tabIndex={shown ? 0 : -1}
                aria-label={s.label}
                aria-current={i === active ? 'step' : undefined}
                title={s.label}
                className="group grid size-4 place-items-center rounded-full sm:size-5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-offset-2 focus-visible:ring-offset-navy"
              >
                <span
                  className={cn(
                    'block size-2.5 rounded-full transition-[transform,background-color] duration-300 group-hover:scale-125',
                    i === active ? 'scale-[1.4] bg-yellow shadow-[0_0_0_3px_rgb(255_198_43/0.3)]' : i < active ? 'bg-yellow' : 'bg-white/45',
                  )}
                />
              </button>
            </li>
          ))}
        </ol>
      </div>
    </nav>
  );
}
