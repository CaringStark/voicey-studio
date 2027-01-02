import { useEffect } from 'react';
import { IS_DESKTOP_TARGET } from '../config/runtime';
import { SITE_OG_IMAGE, SITE_URL } from '../seo/site';

export interface SeoOptions {
  title: string;
  description: string;
  path?: string;
  noindex?: boolean;
}

function setMeta(attr: 'name' | 'property', key: string, content: string): void {
  let el = document.head.querySelector<HTMLMetaElement>(`meta[${attr}="${key}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function setCanonical(href: string | null): void {
  const existing = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!href) {
    existing?.remove();
    return;
  }
  if (existing) {
    existing.href = href;
    return;
  }
  const link = document.createElement('link');
  link.rel = 'canonical';
  link.href = href;
  document.head.appendChild(link);
}

export function useSeo({ title, description, path, noindex = false }: SeoOptions): void {
  useEffect(() => {
    if (typeof document === 'undefined') return;

    const fullTitle = title.includes('Voicey') ? title : `${title} — Voicey`;
    document.title = fullTitle;

    if (IS_DESKTOP_TARGET) return;

    setMeta('name', 'description', description);
    setMeta(
      'name',
      'robots',
      noindex ? 'noindex, nofollow' : 'index, follow, max-image-preview:large'
    );
    setMeta('property', 'og:title', fullTitle);
    setMeta('property', 'og:description', description);
    setMeta('property', 'og:image', SITE_OG_IMAGE);
    setMeta('name', 'twitter:title', fullTitle);
    setMeta('name', 'twitter:description', description);
    setMeta('name', 'twitter:image', SITE_OG_IMAGE);

    if (noindex) {
      setCanonical(null);
      return;
    }

    if (path) {
      const url = `${SITE_URL}${path === '/' ? '/' : path}`;
      setMeta('property', 'og:url', url);
      setCanonical(url);
    }
  }, [title, description, path, noindex]);
}
