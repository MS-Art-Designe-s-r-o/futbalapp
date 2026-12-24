/**
 * Zistenie loga a názvu sponzora z jeho webovej adresy.
 * Sťahuje sa zo servera, preto sú povolené len verejné adresy (ochrana pred SSRF).
 */
import { lookup } from 'node:dns';
import http from 'node:http';
import https from 'node:https';
import { BlockList, isIP, type LookupFunction } from 'node:net';
import { brotliDecompressSync, gunzipSync, inflateSync } from 'node:zlib';

const blocked4 = new BlockList();
for (const [net, bits] of [
  ['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12],
  ['192.0.0.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['224.0.0.0', 4], ['240.0.0.0', 4],
] as const) blocked4.addSubnet(net, bits, 'ipv4');
// IPv6: povolené len globálne unicast adresy, bez tunelov, ktoré môžu niesť privátnu IPv4
const global6 = new BlockList();
global6.addSubnet('2000::', 3, 'ipv6');
const tunnel6 = new BlockList();
tunnel6.addSubnet('2001::', 32, 'ipv6');
tunnel6.addSubnet('2002::', 16, 'ipv6');

export function isPublicAddress(ip: string): boolean {
  const family = isIP(ip);
  if (family === 4) return !blocked4.check(ip, 'ipv4');
  if (family === 6) return global6.check(ip, 'ipv6') && !tunnel6.check(ip, 'ipv6');
  return false;
}

/** DNS preklad použitý priamo pri pripojení, aby sa adresa po kontrole nedala vymeniť. */
const safeLookup: LookupFunction = (hostname, options, callback) => {
  lookup(hostname, { ...options, all: true }, (err, addresses) => {
    if (err) return callback(err, '', 4);
    if (!addresses.length || addresses.some((a) => !isPublicAddress(a.address))) {
      return callback(new Error('Adresa nie je verejná'), '', 4);
    }
    if (options.all) return (callback as unknown as (e: null, a: typeof addresses) => void)(null, addresses);
    callback(null, addresses[0]!.address, addresses[0]!.family);
  });
};

export interface Downloaded {
  url: string;
  contentType: string;
  body: Buffer;
}
export type Download = (url: string, maxBytes: number, truncate?: boolean) => Promise<Downloaded>;

export const download: Download = (url, maxBytes, truncate = false) => {
  const signal = AbortSignal.timeout(7000);
  const get = (target: string, redirects: number): Promise<Downloaded> =>
    new Promise((resolve, reject) => {
      const u = new URL(target);
      const host = u.hostname.replace(/^\[|\]$/g, '');
      if ((u.protocol !== 'http:' && u.protocol !== 'https:') || u.port || u.username || u.password) {
        return reject(new Error('Nepovolená adresa'));
      }
      // pri IP adrese sa lookup nevolá, treba ju skontrolovať tu
      if (isIP(host) && !isPublicAddress(host)) return reject(new Error('Adresa nie je verejná'));
      const req = (u.protocol === 'https:' ? https : http).get(
        u,
        {
          lookup: safeLookup,
          signal,
          headers: {
            'User-Agent': 'Mozilla/5.0 (compatible; FKKNV-portal/1.0)',
            Accept: 'text/html,image/*;q=0.9,*/*;q=0.5',
            'Accept-Encoding': 'gzip',
          },
        },
        (res) => {
          const status = res.statusCode ?? 0;
          if (status >= 300 && status < 400 && res.headers.location) {
            res.destroy();
            if (redirects >= 4) return reject(new Error('Príliš veľa presmerovaní'));
            return resolve(get(new URL(res.headers.location, u).toString(), redirects + 1));
          }
          if (status !== 200) {
            res.destroy();
            return reject(new Error(`Web odpovedal chybou ${status}`));
          }
          const chunks: Buffer[] = [];
          let size = 0;
          const finish = () => {
            try {
              let body = Buffer.concat(chunks);
              const enc = res.headers['content-encoding'];
              // flush: Z_SYNC_FLUSH (2) rozbalí aj skrátený (truncate) obsah
              const opts = { maxOutputLength: maxBytes * 8, finishFlush: 2 };
              if (enc === 'gzip') body = gunzipSync(body, opts);
              else if (enc === 'deflate') body = inflateSync(body, opts);
              else if (enc === 'br') body = brotliDecompressSync(body, { maxOutputLength: maxBytes * 8 });
              resolve({ url: u.toString(), contentType: String(res.headers['content-type'] ?? ''), body });
            } catch (e) {
              reject(e);
            }
          };
          res.on('data', (chunk: Buffer) => {
            size += chunk.length;
            chunks.push(chunk);
            if (size > maxBytes) {
              if (truncate) finish();
              else reject(new Error('Súbor je príliš veľký'));
              res.destroy();
            }
          });
          res.on('end', finish);
          res.on('error', reject);
        },
      );
      req.on('error', reject);
    });
  return get(url, 0);
};

/** Typ obrázka podľa obsahu (hlavičke servera sa neverí). */
export function sniffImage(b: Buffer): string | null {
  if (b.length < 12) return null;
  if (b.readUInt32BE(0) === 0x89504e47) return 'image/png';
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') return 'image/webp';
  if (b.toString('latin1', 0, 4) === 'GIF8') return 'image/gif';
  if (b.readUInt32BE(0) === 0x00000100) return 'image/x-icon';
  const head = b.toString('utf8', 0, 1000).replace(/^\uFEFF/, '').trimStart();
  if (head.startsWith('<') && /<svg[\s>]/i.test(head) && !/<html[\s>]/i.test(head)) return 'image/svg+xml';
  return null;
}

const decodeEntities = (s: string): string =>
  s.replace(/&(#x?[0-9a-f]+|amp|quot|apos|lt|gt|nbsp|ndash|mdash);/gi, (all, e: string) => {
    if (e[0] === '#') {
      const code = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return code <= 0x10ffff ? String.fromCodePoint(code) : all;
    }
    const named: Record<string, string> = { amp: '&', quot: '"', apos: "'", lt: '<', gt: '>', nbsp: ' ', ndash: '–', mdash: '—' };
    return named[e.toLowerCase()] ?? all;
  });

function attrs(tag: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const m of tag.matchAll(/([^\s=<>"'/]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/g)) {
    out[m[1]!.toLowerCase()] = decodeEntities(m[2] ?? m[3] ?? m[4] ?? '');
  }
  return out;
}

function jsonLd(html: string): { logos: string[]; name?: string } {
  const logos: string[] = [];
  let name: string | undefined;
  const walk = (node: unknown, depth: number) => {
    if (!node || typeof node !== 'object' || depth > 6) return;
    if (Array.isArray(node)) return node.forEach((n) => walk(n, depth + 1));
    const o = node as Record<string, unknown>;
    const logo = o.logo;
    const src = typeof logo === 'string' ? logo : (logo as { url?: unknown } | undefined)?.url;
    if (typeof src === 'string') {
      logos.push(src);
      if (!name && typeof o.name === 'string') name = o.name;
    }
    Object.values(o).forEach((v) => walk(v, depth + 1));
  };
  for (const m of html.matchAll(/<script[^>]*application\/ld\+json[^>]*>([\s\S]*?)<\/script>/gi)) {
    try {
      walk(JSON.parse(m[1]!), 0);
    } catch {
      // chybný JSON na cudzom webe ignorujeme
    }
  }
  return { logos, name };
}

/** Z HTML vyberie názov firmy a adresy obrázkov, ktoré môžu byť logom (od najpravdepodobnejšieho). */
export function parseSite(html: string, pageUrl: string): { name: string; images: string[] } {
  const found: { url: string; score: number }[] = [];
  const base = attrs(/<base\b[^>]*>/i.exec(html)?.[0] ?? '').href;
  const add = (src: string | undefined, score: number) => {
    if (!src || src.startsWith('data:')) return;
    try {
      const u = new URL(src.trim(), base ? new URL(base, pageUrl) : pageUrl);
      if (u.protocol === 'http:' || u.protocol === 'https:') found.push({ url: u.toString(), score });
    } catch {
      // neplatná adresa
    }
  };

  const ld = jsonLd(html);
  ld.logos.forEach((l) => add(l, 100));

  const headerEnd = html.search(/<\/header>/i);
  let order = 0;
  for (const m of html.matchAll(/<img\b[^>]*>/gi)) {
    const a = attrs(m[0]);
    const src = a['data-src'] || a['data-lazy-src'] || a.src;
    const hint = `${src} ${a.alt ?? ''} ${a.class ?? ''} ${a.id ?? ''}`.toLowerCase();
    if (!hint.includes('logo')) continue;
    // logá partnerov a platobných kariet na cudzom webe nie sú logom firmy
    const foreign = /partner|sponzor|sponsor|client|klient|visa|mastercard|facebook|instagram|youtube/.test(hint);
    const inHeader = headerEnd > 0 && (m.index ?? 0) < headerEnd;
    add(src, (foreign ? 20 : 80) + (inHeader ? 15 : 0) - Math.min(order++, 10));
  }

  const meta: Record<string, string> = {};
  for (const m of html.matchAll(/<meta\b[^>]*>/gi)) {
    const a = attrs(m[0]);
    const key = (a.property || a.name || '').toLowerCase();
    if (key && a.content && !meta[key]) meta[key] = a.content;
  }
  add(meta['og:logo'], 98);
  add(meta['og:image'], 50);

  for (const m of html.matchAll(/<link\b[^>]*>/gi)) {
    const a = attrs(m[0]);
    const rel = (a.rel ?? '').toLowerCase();
    if (rel.includes('apple-touch-icon')) add(a.href, 70);
    else if (rel.split(/\s+/).includes('icon')) {
      const size = parseInt(a.sizes ?? '', 10) || 0;
      add(a.href, /\.svg(\?|$)/i.test(a.href ?? '') ? 65 : size >= 96 ? 60 : 30);
    }
  }
  add('/favicon.ico', 10);

  const title = decodeEntities(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1] ?? '');
  const domain = new URL(pageUrl).hostname.replace(/^www\./, '');
  const name =
    [meta['og:site_name'], ld.name, title.split(/\s[|–—•·:-]\s|\s*\|\s*/)[0], domain]
      .map((v) => (v ?? '').replace(/\s+/g, ' ').trim())
      .find((v) => v.length >= 2 && !/^(domov|úvod|home|homepage|vitajte)$/i.test(v)) ?? domain;

  const images = [...new Set(found.sort((a, b) => b.score - a.score).map((f) => f.url))];
  return { name: name.slice(0, 120), images };
}

function decodeHtml({ body, contentType }: Downloaded): string {
  const charset =
    /charset=["']?([\w-]+)/i.exec(contentType)?.[1] ?? /<meta[^>]+charset=["']?([\w-]+)/i.exec(body.toString('latin1', 0, 4000))?.[1];
  try {
    return new TextDecoder(charset ?? 'utf-8').decode(body);
  } catch {
    return body.toString('utf8');
  }
}

const MAX_HTML = 2_000_000;
const MAX_IMAGE = 1_300_000;

export interface SiteLogos {
  name: string;
  url: string;
  logos: string[];
}

export async function fetchSiteLogos(url: string, get: Download = download): Promise<SiteLogos> {
  const page = await get(url, MAX_HTML, true);
  const { name, images } = parseSite(decodeHtml(page), page.url);
  // favicon.ico je posledný, ale skúša sa aj vtedy, keď je kandidátov veľa
  const tried = images.length > 10 ? [...images.slice(0, 9), ...images.slice(-1)] : images;
  const results = await Promise.all(
    tried.map(async (src) => {
      try {
        const { body } = await get(src, MAX_IMAGE);
        const mime = sniffImage(body);
        return mime ? `data:${mime};base64,${body.toString('base64')}` : null;
      } catch {
        return null;
      }
    }),
  );
  const logos = [...new Set(results.filter((r): r is string => !!r))].slice(0, 6);
  return { name, url, logos };
}
