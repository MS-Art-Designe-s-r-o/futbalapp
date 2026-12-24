import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { fetchSiteLogos } from './web-logo';

export interface SponsorInput {
  name?: string;
  kind?: string;
  description?: string | null;
  url?: string | null;
  logoDataUrl?: string | null;
  featured?: boolean;
  published?: boolean;
  sortOrder?: number;
}

const LOGO_RE = /^data:image\/(jpeg|png|webp|svg\+xml);base64,[A-Za-z0-9+/=]+$/;
const MAX_LOGO = 2_500_000;

const clean = (v: string | null | undefined, max: number, label: string): string | null => {
  const t = (v ?? '').trim();
  if (!t) return null;
  if (t.length > max) throw new BadRequestException(`${label} je príliš dlhé (max ${max} znakov)`);
  return t;
};

/** Adresa sponzora: len http(s), aby sa na verejný web nedostal `javascript:` odkaz. */
export function cleanSponsorUrl(v: string | null | undefined): string | null {
  const t = clean(v, 300, 'Adresa');
  if (!t) return null;
  const withScheme = /^https?:\/\//i.test(t) ? t : `https://${t}`;
  try {
    const u = new URL(withScheme);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') throw new Error('scheme');
    return u.toString();
  } catch {
    throw new BadRequestException('Adresa webu sponzora nie je platná');
  }
}

/** Sponzori klubu: správa pre vedenie, verejne sa zobrazujú len zverejnení. */
@Injectable()
export class SponsorsService {
  constructor(private readonly prisma: PrismaService) {}

  async listAll() {
    const rows = await this.prisma.sponsor.findMany({ orderBy: [{ sortOrder: 'asc' }, { createdAt: 'asc' }] });
    return rows;
  }

  private validateLogo(v: string | null | undefined): string {
    if (!v || v.length > MAX_LOGO || !LOGO_RE.test(v)) {
      throw new BadRequestException('Logo musí byť obrázok (PNG, JPEG, WebP alebo SVG) do 1,8 MB');
    }
    return v;
  }

  async fromWeb(input: string | undefined) {
    const url = cleanSponsorUrl(typeof input === 'string' ? input : null);
    if (!url) throw new BadRequestException('Zadajte adresu webu sponzora');
    try {
      return await fetchSiteLogos(url);
    } catch {
      throw new BadRequestException('Web sponzora sa nepodarilo načítať. Skontrolujte adresu alebo nahrajte logo ručne.');
    }
  }

  async create(input: SponsorInput) {
    const name = clean(input.name, 120, 'Názov');
    if (!name || name.length < 2) throw new BadRequestException('Zadajte názov sponzora');
    const kind = input.kind === 'PROJECT' ? 'PROJECT' : 'PARTNER';
    const row = await this.prisma.sponsor.create({
      data: {
        name,
        kind,
        description: clean(input.description, 1000, 'Popis'),
        url: cleanSponsorUrl(input.url),
        logoDataUrl: this.validateLogo(input.logoDataUrl),
        featured: !!input.featured,
        published: input.published !== false,
        sortOrder: Number.isFinite(input.sortOrder) ? Math.trunc(input.sortOrder as number) : 0,
      },
    });
    return row;
  }

  async update(id: string, input: SponsorInput) {
    const existing = await this.prisma.sponsor.findUnique({ where: { id }, select: { id: true } });
    if (!existing) throw new NotFoundException('Sponzor neexistuje');
    const data: Record<string, unknown> = {};
    if (input.name !== undefined) {
      const name = clean(input.name, 120, 'Názov');
      if (!name || name.length < 2) throw new BadRequestException('Zadajte názov sponzora');
      data.name = name;
    }
    if (input.kind !== undefined) data.kind = input.kind === 'PROJECT' ? 'PROJECT' : 'PARTNER';
    if (input.description !== undefined) data.description = clean(input.description, 1000, 'Popis');
    if (input.url !== undefined) data.url = cleanSponsorUrl(input.url);
    if (input.logoDataUrl !== undefined) data.logoDataUrl = this.validateLogo(input.logoDataUrl);
    if (input.featured !== undefined) data.featured = !!input.featured;
    if (input.published !== undefined) data.published = !!input.published;
    if (input.sortOrder !== undefined && Number.isFinite(input.sortOrder)) data.sortOrder = Math.trunc(input.sortOrder);
    return this.prisma.sponsor.update({ where: { id }, data });
  }

  async remove(id: string) {
    const existing = await this.prisma.sponsor.findUnique({ where: { id }, select: { id: true } });
    if (!existing) throw new NotFoundException('Sponzor neexistuje');
    await this.prisma.sponsor.delete({ where: { id } });
    return { ok: true };
  }
}
