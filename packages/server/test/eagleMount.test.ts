import { describe, expect, it } from 'vitest';
import { bagTotals, defaultAppearance, emptyMap, MOUNT_SPEED_MULTIPLIER, REGEN_DELAY_MS } from '@mmo/shared';
import type { Inventory, ServerMsg } from '@mmo/shared';
import { World } from '../src/world';

function join(world: World, items: Inventory, characterId: number, x = 50.5, z = 52.5, hp = 100) {
  const messages: ServerMsg[] = [];
  const id = world.join(`飞鹰测试${characterId}`, { send: msg => messages.push(msg) }, 0,
    { x, z }, hp, items, null,
    { characterId, faction: 'stonewatch', appearance: defaultAppearance('male') });
  return { id, messages };
}

describe('飞鹰坐骑', () => {
  it('召唤与收回都不消耗物品，并向周围广播坐骑状态', () => {
    const world = new World(emptyMap(), () => .9);
    const rider = join(world, { eagle_mount: 1, potion: 1 }, 1);
    const watcher = join(world, {}, 2, 51.5, 52.5);
    expect(world.useItem(rider.id, 'eagle_mount', 7_000)).toBe(true);
    const p = world['players'].get(rider.id)!;
    expect(p.mount).toBe('eagle');
    expect(bagTotals(p.bag).eagle_mount).toBe(1);
    expect(rider.messages).toContainEqual({ t: 'mount', id: rider.id, mount: 'eagle' });
    expect(watcher.messages).toContainEqual({ t: 'mount', id: rider.id, mount: 'eagle' });
    // 后续进入视野的玩家能从 enter 恢复骑乘外观。
    const late = join(world, {}, 3, 52.5, 52.5);
    const entered = late.messages.flatMap(m => m.t === 'enter' ? m.entities : [])
      .find(e => e.kind === 'player' && e.id === rider.id);
    expect(entered?.kind === 'player' && entered.mount).toBe('eagle');

    expect(world.useItem(rider.id, 'eagle_mount', 7_200)).toBe(true);
    expect(p.mount).toBeUndefined();
    expect(bagTotals(p.bag).eagle_mount).toBe(1);
    expect(rider.messages).toContainEqual({ t: 'mount', id: rider.id, mount: null });
    expect(watcher.messages).toContainEqual({ t: 'mount', id: rider.id, mount: null });
  });

  it('脱战冷却、倒地、单挑和背包缺物品时不能起飞，单挑请求会先落地', () => {
    const world = new World(emptyMap(), () => .9);
    const rider = join(world, { eagle_mount: 1, potion: 1 }, 1);
    const rival = join(world, { eagle_mount: 1 }, 2, 51.5, 52.5);
    const p = world['players'].get(rider.id)!;
    p.lastCombatAt = 5_000;
    expect(world.useItem(rider.id, 'eagle_mount', 6_000)).toBe(false);
    expect(rider.messages).toContainEqual({ t: 'useError', item: 'eagle_mount', reason: 'inCombat' });
    expect(world.useItem(rider.id, 'eagle_mount', 5_000 + REGEN_DELAY_MS)).toBe(true);

    // 单挑请求前自动落地，之后仍可按单挑规则重新召唤。
    world.duel(rider.id, { t: 'duelInvite', targetId: rival.id }, 30_000);
    expect(p.mount).toBeUndefined();
    expect(bagTotals(world['players'].get(rival.id)!.bag).eagle_mount).toBe(1);
    expect(world.useItem(rival.id, 'eagle_mount', 40_000)).toBe(true);
    world.duel(rival.id, { t: 'duelInvite', targetId: rider.id }, 40_100);
    expect(world['players'].get(rival.id)!.mount).toBeUndefined();

    const empty = join(world, {}, 3);
    expect(world.useItem(empty.id, 'eagle_mount', 50_000)).toBe(false);
    expect(empty.messages.filter(m => m.t === 'mount')).toHaveLength(0);
    p.dead = true;
    expect(world.useItem(rider.id, 'eagle_mount', 60_000)).toBe(false);
  });

  it('骑乘时保持独立航速，并禁止战斗、施法、交互、交易与使用其他物品', () => {
    const world = new World(emptyMap(), () => .9);
    const rider = join(world, { eagle_mount: 1, potion: 1 }, 1);
    const p = world['players'].get(rider.id)!;
    expect(world.useItem(rider.id, 'eagle_mount', 7_000)).toBe(true);
    expect(world['playerSpeedFactor'](p, 7_000)).toBe(MOUNT_SPEED_MULTIPLIER);

    expect(world.useItem(rider.id, 'potion', 7_100)).toBe(false);
    expect(rider.messages).toContainEqual({ t: 'useError', item: 'potion', reason: 'busy' });
    expect(world.useSkill(rider.id, 'jump', 7_100)).toBe(false);
    expect(rider.messages).toContainEqual({ t: 'skillError', skill: 'jump', reason: 'mounted' });
    expect(world.setTarget(rider.id, 99, 1, false, false, 7_100)).toBe(false);
    expect(world.interact(rider.id, 'none', 7_100)).toBe(false);
    expect(world.buy(rider.id, 'potion', 1)).toBe(false);
    expect(bagTotals(p.bag).potion).toBe(1);

    // 落地后立即恢复地面规则。
    expect(world.useItem(rider.id, 'eagle_mount', 7_200)).toBe(true);
    expect(world['playerSpeedFactor'](p, 7_200)).toBe(1);
    p.hp = 50;
    expect(world.useItem(rider.id, 'potion', 7_300)).toBe(true);
  });

  it('受击、死亡和断线都会自动落地', () => {
    const world = new World(emptyMap(), () => .9);
    const rider = join(world, { eagle_mount: 1 }, 1);
    const p = world['players'].get(rider.id)!;
    const wolfId = world.spawnMonster(51.5, 52.5, 'wolf', 1);
    const wolf = world['monsters'].find(m => m.id === wolfId)!;

    expect(world.useItem(rider.id, 'eagle_mount', 7_000)).toBe(true);
    world['dealDamage'](wolf, p, 5, 8_000);
    expect(p.mount).toBeUndefined();
    expect(rider.messages).toContainEqual({ t: 'mount', id: rider.id, mount: null });

    expect(world.useItem(rider.id, 'eagle_mount', 14_000)).toBe(true);
    world['dealDamage'](wolf, p, 10_000, 15_000);
    expect(p.dead).toBe(true);
    expect(p.mount).toBeUndefined();

    const other = join(world, { eagle_mount: 1 }, 2);
    expect(world.useItem(other.id, 'eagle_mount', 7_000)).toBe(true);
    expect(world['players'].get(other.id)!.mount).toBe('eagle');
    world.disconnect(other.id, 31_000);
    expect(world['players'].get(other.id)!.mount).toBeUndefined();
  });
});
