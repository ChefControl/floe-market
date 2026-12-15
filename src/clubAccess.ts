import { gameSession } from './ecs/session';
import { Activity } from './ecs/activity';
import { clubAccess } from './ecs/access';
import { player } from './player';
import { system } from './fight';

let active: ReturnType<typeof clubAccess> | undefined;
export function access() {
  const session = gameSession();
  return (active ??= clubAccess(session, player.entity!, system, session.world.get(Activity)!.access));
}
