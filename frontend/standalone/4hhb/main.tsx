import { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { FourHHBStructureViewer } from '../../src/components/references/CuratedStructureViewer';
import { COPY, LANGUAGES, normalizeLocale, tag, type Locale } from './locales';
import './viewer.css';

const CHAINS = { all: ['A', 'B', 'C', 'D'], alpha: ['A', 'C'], beta: ['B', 'D'] };
const localeFromUrl = () => normalizeLocale(new URL(location.href).searchParams.get('lang'));

function ResearchViewer() {
  const [subunit, setSubunit] = useState<keyof typeof CHAINS>('all');
  const [locale, setLocale] = useState(localeFromUrl);
  const { page, viewer } = COPY[locale];
  useEffect(() => {
    document.documentElement.lang = tag(locale);
    document.documentElement.dir = locale === 'ar' ? 'rtl' : 'ltr';
    document.title = `${page.title} · GenoPedia`;
  }, [locale, page.title]);
  useEffect(() => {
    const syncLocale = () => setLocale(localeFromUrl());
    window.addEventListener('popstate', syncLocale);
    return () => window.removeEventListener('popstate', syncLocale);
  }, []);

  return (
    <main className="mx-auto max-w-3xl px-4 py-8 text-slate-100 md:py-12">
      <label className="flex flex-wrap items-center gap-3 text-sm" htmlFor="locale">{page.language}
        <select id="locale" className="rounded border border-slate-500 bg-slate-900 px-2 py-1"
          value={locale} onChange={e => {
            const next = normalizeLocale(e.currentTarget.value);
            const url = new URL(location.href);
            url.searchParams.set('lang', next);
            history.replaceState(null, '', url);
            setLocale(next);
          }}>
          {(Object.keys(LANGUAGES) as Locale[]).map(key =>
            <option key={key} lang={tag(key)} dir={key === 'ar' ? 'rtl' : 'ltr'} value={key}>{LANGUAGES[key]}</option>)}
        </select>
      </label>
      <p className="mt-4 text-sm font-semibold text-brand-300">{page.eyebrow}</p>
      <h1 className="mt-2 text-3xl font-bold">{page.title}</h1>
      <p className="mb-5 mt-3 text-sm text-slate-300">{page.intro}</p>
      <label className="flex flex-wrap items-center gap-3 text-sm" htmlFor="subunit">{page.chainView}
        <select id="subunit" className="rounded border border-slate-500 bg-slate-900 px-2 py-1"
          value={subunit} onChange={e => {
            const next = e.currentTarget.value;
            setSubunit(next === 'alpha' || next === 'beta' ? next : 'all');
          }}>
          <option value="all">{page.all}</option>
          <option value="alpha">{page.alpha}</option>
          <option value="beta">{page.beta}</option>
        </select>
      </label>
      <FourHHBStructureViewer displayedChains={CHAINS[subunit]} copy={viewer} locale={tag(locale)} headingLevel={2} />
      <p className="mt-4">
        <a className="inline-block rounded border border-slate-500 px-3 py-2 text-sm text-brand-300 underline underline-offset-4"
          href={`https://atlasworkbench.pages.dev/install/genopedia/?lang=${locale}`}>
          {page.install}
        </a>
      </p>
      <p className="mt-4 text-sm text-slate-400">{page.privacy}</p>
    </main>
  );
}

createRoot(document.getElementById('root')!).render(<ResearchViewer />);
