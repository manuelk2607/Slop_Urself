import { gameDe } from '../i18n/game-de';
import { gameEn } from '../i18n/game-en';
import { localeCookie, localeKey, messages, normalizeLocale, savedLocale, type Locale } from '../i18n/worlds';

export type Key = keyof typeof gameDe;
type Attribute = 'aria-label' | 'title' | 'alt' | 'placeholder';
type Value = string | number;
const catalogues = { de: gameDe, en: gameEn };
const attributes = ['aria-label', 'title', 'alt', 'placeholder'] as const;
const liveCopy = new WeakMap<Element, Map<Attribute | 'text', { render: () => string; last: string }>>();

export function initialLanguage(): Locale {
    let preference: Locale | undefined;
    try { preference = normalizeLocale(localStorage.getItem(localeKey)); } catch { /* Storage is optional. */ }
    return savedLocale(document.cookie) ?? preference
        ?? (navigator.languages ?? [navigator.language]).map(normalizeLocale).find(Boolean) ?? 'de';
}

export const language = (): Locale => document.documentElement.lang === 'en' ? 'en' : 'de';
export const number = (value: number, options?: Intl.NumberFormatOptions) => new Intl.NumberFormat(language(), options).format(value);
export const date = (value: string | number | Date) => new Intl.DateTimeFormat(language(), { dateStyle: 'medium' }).format(new Date(value));

export function count(value: number, singular: Key, plural: Key) {
    return t(value === 1 ? singular : plural, value);
}

export function t(key: Key, ...values: Value[]) {
    return catalogues[language()][key].replace(/\{(\d+)\}/g, (original, index) => {
        const value = values[Number(index)];
        return typeof value === 'number' ? number(value) : value ?? original;
    });
}

// Older game and API responses still carry German system messages on the wire.
const legacyCopy = new Map<string, Key>(Object.entries(gameDe).map(([key, text]) => [text, key as Key]));
const localizedCopy = new Map<string, Key>(Object.entries(gameEn).map(([key, text]) => [text, key as Key]));

export function systemText(message: string, fallback?: Key) {
    const key = legacyCopy.get(message) ?? localizedCopy.get(message);
    if (key) return t(key);
    const departing = /^(.+) hat das Spiel verlassen\.$/.exec(message);
    if (departing) return t('leftRoomParticipant', departing[1]);
    return language() === 'en' && fallback ? t(fallback) : message;
}

function read(node: Element, attribute: Attribute | 'text') {
    return attribute === 'text' ? node.textContent : node.getAttribute(attribute);
}

function write(node: Element, attribute: Attribute | 'text', value: string) {
    if (read(node, attribute) === value) return;
    if (attribute === 'text') node.textContent = value;
    else node.setAttribute(attribute, value);
}

// Keep translated copy attached to the existing control, including in an open room or dialog.
export function copy(node: Element, render: () => string, attribute: Attribute | 'text' = 'text') {
    const bindings = liveCopy.get(node) ?? new Map();
    const last = render();
    bindings.set(attribute, { render, last });
    liveCopy.set(node, bindings);
    node.setAttribute('data-ui-dynamic', '');
    write(node, attribute, last);
}

export function label(node: Element, key: Key, ...values: Value[]) {
    copy(node, () => t(key, ...values));
}

function localize(locale: Locale) {
    document.documentElement.lang = locale;
    document.title = t('pageTitle');
    const fields = ['text', ...attributes] as const;
    document.querySelectorAll(fields.map(field => `[data-ui-${field}]`).concat('[data-ui-dynamic]').join(',')).forEach(node => {
        const bindings = liveCopy.get(node);
        for (const field of fields) {
            const binding = bindings?.get(field);
            if (binding) {
                if (read(node, field) !== binding.last) { bindings?.delete(field); continue; }
                binding.last = binding.render();
                write(node, field, binding.last);
            } else {
                const key = node.getAttribute(`data-ui-${field}`);
                if (key && Object.hasOwn(catalogues[locale], key)) write(node, field, t(key as Key));
            }
        }
    });
    document.querySelector('[data-ui-label-worlds]')?.setAttribute('aria-label', messages[locale].language);
    document.querySelectorAll<HTMLButtonElement>('[data-game-locale]').forEach(button => {
        button.setAttribute('aria-pressed', String(button.dataset.gameLocale === locale));
    });
    for (const link of document.querySelectorAll<HTMLAnchorElement>('#worldsSignIn a, #worldsAccount')) {
        const url = new URL(link.href);
        url.searchParams.set('ui_locales', locale);
        link.href = url.pathname + url.search;
    }
    const hub = document.querySelector<HTMLAnchorElement>('#worldsHubLink');
    if (hub) hub.href = `https://worlds-hub.maki26.workers.dev/${locale === 'en' ? 'en/' : ''}`;
}

export function initializeLanguage() {
    localize(initialLanguage());
    document.querySelectorAll<HTMLButtonElement>('[data-game-locale]').forEach(button => {
        button.addEventListener('click', () => {
            const next = normalizeLocale(button.dataset.gameLocale);
            if (!next || next === language()) return;
            try { localStorage.setItem(localeKey, next); } catch { /* Cookie preference is still available. */ }
            document.cookie = `${localeCookie}=${next}; Path=/; Max-Age=31536000; Secure; SameSite=Lax`;
            localize(next);
        });
    });
}
