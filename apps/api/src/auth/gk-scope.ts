import type { PrismaService } from '../prisma/prisma.service';
import type { AuthUser } from './current-user.decorator';
import { coachTeamIds, isGkCoach, isStaff } from './scope';

/** Hráč-brankár: zaškrtnutý „Brankár“ alebo postavenie GK (hlavné či druhé). */
export const goalkeeperWhere = {
  OR: [{ isGoalkeeper: true }, { position: 'GK' }, { position2: 'GK' }],
};

/** Je tréner aj tréner bežného (nie brankárskeho) družstva? Tréner brankárov sám o sebe nie. */
export async function hasRegularCoachScope(prisma: PrismaService, user: AuthUser): Promise<boolean> {
  const ids = coachTeamIds(user);
  if (ids.length === 0) return false;
  const rows = await prisma.team.findMany({ where: { id: { in: ids }, isGoalkeeperGroup: false }, select: { id: true }, take: 1 });
  return rows.length > 0;
}

/**
 * Smie používateľ spravovať brankársku časť klubu (skupiny Brankári: tréningy, a hráčov-brankárov)?
 *  - vedenie áno,
 *  - tréner brankárov áno (a len ju),
 *  - tréner bežného družstva áno (okrem vlastného družstva smie upravovať aj brankárske tréningy a brankárov).
 */
export async function canManageGoalkeepers(prisma: PrismaService, user: AuthUser): Promise<boolean> {
  if (isStaff(user) || isGkCoach(user)) return true;
  return hasRegularCoachScope(prisma, user);
}
