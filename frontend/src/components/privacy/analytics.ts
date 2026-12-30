// Enable only after the owner approves the published policy and analytics configuration.
export const analyticsApproved = true;
const measurementId = 'G-W9CWJK87KH';
const disableKey = 'ga-disable-G-W9CWJK87KH';
export const preferenceKey = 'kaipso.analytics.v1';
const expiryKey = 'kaipso.analytics.expires';
const lifetimeSeconds = 60 * 24 * 60 * 60;
export type Preference = 'accepted' | 'rejected';

declare global {
    interface Window {
        dataLayer?: IArguments[];
        [disableKey]?: boolean;
    }
}

export function readPreference(): Preference | null {
    try {
        const value = localStorage.getItem(preferenceKey);
        return value === 'accepted' || value === 'rejected' ? value : null;
    } catch {
        return null;
    }
}

function tag(..._args: unknown[]) {
    window.dataLayer?.push(arguments);
}

const advertising = {
    ad_storage: 'denied',
    ad_user_data: 'denied',
    ad_personalization: 'denied',
};

let active = false;

function cookieExpiry() {
    // GA4 rewrites its session cookie even with cookie_update disabled.
    // Pin both cookies to the first visit's deadline across page loads.
    const now = Date.now();
    const saved = Number(localStorage.getItem(expiryKey));
    if (saved > now && saved <= now + lifetimeSeconds * 1000) return saved;
    const expiry = now + lifetimeSeconds * 1000;
    localStorage.setItem(expiryKey, String(expiry));
    return expiry;
}

function trackLink(event: MouseEvent) {
    if (!active || !(event.target instanceof Element)) return;
    const link = event.target.closest('a[href]');
    if (!(link instanceof HTMLAnchorElement)) return;
    const url = new URL(link.href);
    if (url.protocol !== 'https:' || url.origin === location.origin) return;
    const host = url.hostname;
    const github = host === 'github.com';
    const documentation = [
        'docs.pydantic.dev',
        'platform.openai.com',
        'docs.github.com',
        'docs.astral.sh',
    ].includes(host);
    if (!github && !documentation) return;
    tag('event', 'outbound_link', {
        destination: github ? 'github' : 'documentation',
        link_domain: host,
    });
}

export function enableAnalytics() {
    if (!analyticsApproved || active || readPreference() !== 'accepted') return;
    // Keep arbitrary query strings and fragments out of the tag's automatic context.
    if (location.search || location.hash) return;
    const canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) return;
    const page = new URL(canonical.href);
    if (
        page.origin !== 'https://kaipso.com' ||
        page.pathname !== location.pathname ||
        page.search ||
        page.hash
    )
        return;
    const article = page.pathname.match(/^\/blog\/([a-z0-9-]+)\/$/);
    if (!article && !['/', '/blog/', '/privacy/'].includes(page.pathname)) return;

    let expiry: number;
    try {
        expiry = cookieExpiry();
    } catch {
        return;
    }
    active = true;
    window[disableKey] = false;
    window.dataLayer ??= [];
    tag('consent', 'default', { ...advertising, analytics_storage: 'denied' });
    tag('consent', 'update', { ...advertising, analytics_storage: 'granted' });
    const config = {
        send_page_view: false,
        cookie_expires: lifetimeSeconds,
        cookie_update: false,
        cookie_flags: 'SameSite=Lax;Secure;Expires=' + new Date(expiry).toUTCString(),
        allow_google_signals: false,
        allow_ad_personalization_signals: false,
        page_location: page.href,
        // An empty string lets the tag fall back to document.referrer.
        page_referrer: ' ',
        ignore_referrer: true,
    };
    // Apply the settings before the tag initializes its first automatic event.
    tag('set', config);
    tag('js', new Date());
    tag('config', measurementId, config);
    tag('event', 'page_view', { page_location: page.href, page_title: document.title });
    if (article) tag('event', 'article_view', { article_slug: article[1] });
    document.addEventListener('click', trackLink, true);
    const script = document.createElement('script');
    script.async = true;
    script.src = 'https://www.googletagmanager.com/gtag/js?id=' + measurementId;
    document.head.append(script);
}

export function disableAnalytics() {
    window[disableKey] = true;
    const wasActive = active;
    active = false;
    if (wasActive) {
        document.removeEventListener('click', trackLink, true);
        tag('consent', 'update', { ...advertising, analytics_storage: 'denied' });
    }
    try {
        localStorage.removeItem(expiryKey);
    } catch {
        // Cookie cleanup must still run if browser storage is unavailable.
    }
    for (const cookie of document.cookie.split(';')) {
        const name = cookie.split('=')[0].trim();
        if (!/^_ga(?:_[A-Z0-9]+)?$/.test(name)) continue;
        document.cookie = name + '=; Max-Age=0; Path=/';
        document.cookie = name + '=; Max-Age=0; Path=/; Domain=' + location.hostname;
    }
    // A fresh document removes the already loaded SDK and its listeners.
    if (wasActive) location.reload();
}

export function savePreference(value: Preference) {
    try {
        localStorage.setItem(preferenceKey, value);
    } catch {
        // Never start analytics when the browser cannot store a choice.
        disableAnalytics();
        return false;
    }
    if (value === 'accepted') enableAnalytics();
    else disableAnalytics();
    return true;
}
