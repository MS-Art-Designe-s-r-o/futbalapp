/**
 * Kontrola gratulácií (meniny / narodeniny) — NIČ NEODOSIELA.
 *   npx ts-node prisma/greetings-report.ts            # najbližších 14 dní + mená bez meniny
 *   npx ts-node prisma/greetings-report.ts 30         # najbližších 30 dní
 */
import { PrismaClient } from '@prisma/client';
import { GreetingsService, bratislavaToday } from '../src/greetings/greetings.service';

const days = Number(process.argv[2] ?? 14) || 14;
const prisma = new PrismaClient();

async function main() {
  const svc = new GreetingsService(prisma as never, {} as never, {} as never);
  const { upcoming, unmatched } = await svc.preview(bratislavaToday(), days);
  console.log(`\nGratulácie v najbližších ${days} dňoch: ${upcoming.length}`);
  for (const u of upcoming) console.log(`  ${u.date}  ${u.kind === 'BIRTHDAY' ? 'narodeniny' : 'meniny    '}  ${u.member}  (príjemcov: ${u.recipients})`);
  console.log(`\nKrstné mená bez nájdenej meniny (${unmatched.length}) — dostanú len narodeniny:`);
  console.log('  ' + (unmatched.join(', ') || '—'));
}

main().finally(() => prisma.$disconnect());
