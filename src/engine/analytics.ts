export type FunnelEventName =
  | 'page_view'
  | 'run_audit'
  | 'run_humanize'
  | 'run_plagiarism'
  | 'run_serp'
  | 'open_auth'
  | 'register_trial'
  | 'open_pricing'
  | 'create_qr_order'
  | 'payment_approved'
  | 'click_support'
  | 'click_before_after_cta';

export interface GrowthPublicConfig {
  zaloUrl: string;
  ga4Id: string;
  clarityId: string;
  googleClientId?: string;
}

interface UtmSnapshot {
  utmSource: string;
  utmMedium: string;
  utmCampaign: string;
}

const UTM_KEY = 'vh_utm_snapshot_v1';

export function captureUtmFromUrl(): UtmSnapshot {
  if (typeof window === 'undefined') {
    return { utmSource: '', utmMedium: '', utmCampaign: '' };
  }
  try {
    const sp = new URLSearchParams(window.location.search);
    const utmSource = (sp.get('utm_source') || (sp.get('ref') ? 'referral' : '')).trim().slice(0, 60);
    const utmMedium = (sp.get('utm_medium') || (sp.get('ref') ? 'ref_link' : '')).trim().slice(0, 60);
    const utmCampaign = (sp.get('utm_campaign') || sp.get('ref') || '').trim().slice(0, 80);
    if (utmSource || utmMedium || utmCampaign) {
      const snap = { utmSource, utmMedium, utmCampaign };
      sessionStorage.setItem(UTM_KEY, JSON.stringify(snap));
      return snap;
    }
    const saved = sessionStorage.getItem(UTM_KEY);
    if (saved) return JSON.parse(saved) as UtmSnapshot;
  } catch {
    // ignore
  }
  return { utmSource: '', utmMedium: '', utmCampaign: '' };
}

export function trackFunnelEvent(
  event: FunnelEventName,
  meta?: Record<string, string | number | boolean>
): void {
  if (typeof window === 'undefined' || location.hash.startsWith('#review=')) return;
  try {
    const utm = captureUtmFromUrl();
    const payload = JSON.stringify({
      event,
      path: `${window.location.pathname}${window.location.hash || ''}`.slice(0, 160),
      referrer: (document.referrer || '').slice(0, 200),
      ...utm,
      meta: meta || {},
    });

    if (navigator.sendBeacon) {
      const blob = new Blob([payload], { type: 'application/json' });
      navigator.sendBeacon('/api/track', blob);
    } else {
      void fetch('/api/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: payload,
        keepalive: true,
      });
    }

    const w = window as unknown as { gtag?: (...args: unknown[]) => void };
    if (typeof w.gtag === 'function') {
      w.gtag('event', event, meta || {});
    }
  } catch {
    // never break UX on analytics failure
  }
}

let loadedGa4 = '';
let loadedClarity = '';

export function initThirdPartyAnalytics(cfg?: GrowthPublicConfig | null): void {
  if (typeof window === 'undefined' || !cfg || location.hash.startsWith('#review=')) return;

  if (cfg.ga4Id && /^G-[A-Z0-9]{6,16}$/.test(cfg.ga4Id) && loadedGa4 !== cfg.ga4Id) {
    loadedGa4 = cfg.ga4Id;
    const s = document.createElement('script');
    s.async = true;
    s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(cfg.ga4Id)}`;
    document.head.appendChild(s);

    const w = window as unknown as { dataLayer?: unknown[]; gtag?: (...args: unknown[]) => void };
    const queue = (w.dataLayer = w.dataLayer || []);
    // gtag.js only runs commands queued as an `arguments` object. It ignores plain arrays.
    w.gtag = function gtag() {
      // eslint-disable-next-line prefer-rest-params
      queue.push(arguments);
    };
    w.gtag('js', new Date());
    // The address may carry a report link after "#", so send only the page path.
    w.gtag('config', cfg.ga4Id, { page_location: location.origin + location.pathname + location.search });
  }

  if (cfg.clarityId && /^[a-zA-Z0-9]{6,20}$/.test(cfg.clarityId) && loadedClarity !== cfg.clarityId) {
    loadedClarity = cfg.clarityId;
    // The tag reads the global command queue as soon as it executes.
    type ClarityQueue = ((...args: unknown[]) => void) & { q?: unknown[][] };
    const host = window as Window & { clarity?: ClarityQueue };
    if (!host.clarity) {
      const queued: ClarityQueue = (...args) => { (queued.q ??= []).push(args); };
      host.clarity = queued;
    }
    const s = document.createElement('script');
    s.async = true;
    s.src = `https://www.clarity.ms/tag/${encodeURIComponent(cfg.clarityId)}`;
    document.head.appendChild(s);
  }
}
