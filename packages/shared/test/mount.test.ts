import { describe, expect, it } from 'vitest';
import { ITEMS, ITEM_IDS, MOUNT_SPEED_MULTIPLIER } from '../src';
import { SHOP_GOODS } from '../src/shop';

describe('飞鹰坐骑数据', () => {
  it('飞鹰坐骑可反复使用、不占背包格堆叠，并由商人出售', () => {
    const eagle = ITEMS.eagle_mount;
    expect(eagle.mount).toBe('eagle');
    expect(eagle.usable).toBe(true);
    expect(eagle.stackSize).toBe(1);
    expect(eagle.quality).toBe('rare');
    expect(eagle.buyPrice).toBe(1200);
    expect(eagle.sellPrice).toBe(300);
    expect(SHOP_GOODS).toContain('eagle_mount');
    expect(eagle.description).not.toContain('越过');
  });

  it('所有坐骑物品都无需装备槽、可反复使用且不堆叠；航速倍率大于地面常速', () => {
    for (const id of ITEM_IDS.filter(item => ITEMS[item].mount)) {
      const def = ITEMS[id];
      expect(def.slot).toBeUndefined();
      expect(def.usable).toBe(true);
      expect(def.stackSize).toBe(1);
    }
    expect(MOUNT_SPEED_MULTIPLIER).toBe(1.75);
  });
});