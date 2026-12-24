import { describe, expect, it } from 'vitest';
import { download, fetchSiteLogos, isPublicAddress, parseSite, type Download } from './web-logo';

const PNG = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex');

describe('logo z webu sponzora', () => {
  it('povolí len verejné adresy', () => {
    for (const ip of ['127.0.0.1', '10.0.0.5', '172.18.0.2', '192.168.1.1', '169.254.169.254', '::1', '::ffff:127.0.0.1', 'fd00::1', 'fe80::1']) {
      expect(isPublicAddress(ip), ip).toBe(false);
    }
    expect(isPublicAddress('93.184.216.34')).toBe(true);
    expect(isPublicAddress('2a01:4f8::1')).toBe(true);
  });

  it('nestiahne nič z vnútornej siete', async () => {
    await expect(download('http://127.0.0.1/', 1000)).rejects.toThrow('nie je verejná');
    await expect(download('http://[::1]/', 1000)).rejects.toThrow('nie je verejná');
    await expect(download('http://localhost/', 1000)).rejects.toThrow('nie je verejná');
    await expect(download('http://example.com:3001/', 1000)).rejects.toThrow('Nepovolená');
  });

  it('uprednostní logo v hlavičke pred ikonou a logami partnerov', () => {
    const html = `<title>Úvod | Firma s.r.o.</title><meta property="og:site_name" content="Firma &amp; syn">
      <link rel="icon" href="/fav.png"><header><img class="site-logo" src="img/logo.png"></header>
      <img src="/partner-logo.png" alt="partner">`;
    const r = parseSite(html, 'https://www.firma.sk/sk/');
    expect(r.name).toBe('Firma & syn');
    expect(r.images[0]).toBe('https://www.firma.sk/sk/img/logo.png');
    expect(r.images.indexOf('https://www.firma.sk/fav.png')).toBeGreaterThan(0);
  });

  it('vráti len skutočné obrázky', async () => {
    const get: Download = async (url) => {
      if (url === 'https://firma.sk/') {
        return { url, contentType: 'text/html', body: Buffer.from('<img src="/logo.png"><meta property="og:image" content="/chyba.png">') };
      }
      return { url, contentType: 'image/png', body: url.endsWith('/logo.png') ? PNG : Buffer.from('<html>404</html>') };
    };
    const r = await fetchSiteLogos('https://firma.sk/', get);
    expect(r.name).toBe('firma.sk');
    expect(r.logos).toEqual([`data:image/png;base64,${PNG.toString('base64')}`]);
  });
});
