import { describe, expect, it } from 'vitest';
import type { Bag } from '@mmo/shared';
import { EagleMount } from '../src/eagleMount';
import { itemContextActions } from '../src/bagActions';

describe('飞鹰坐骑外观与背包操作', () => {
  it('起飞后展开到完整体型，坐骑高度与骑手抬升平滑上升', () => {
    const eagle = new EagleMount();
    expect(eagle.visible).toBe(false);
    expect(eagle.riderLift).toBe(0);
    eagle.setMounted(true);
    eagle.update(0.225, false, 0);
    expect(eagle.visible).toBe(true);
    expect(eagle.root.visible).toBe(true);
    const mid = eagle.riderLift;
    expect(mid).toBeGreaterThan(0.4);
    expect(mid).toBeLessThan(0.8);
    eagle.update(0.5, false, 0);
    expect(eagle.riderLift).toBeGreaterThan(mid);
    expect(eagle.riderLift).toBeGreaterThan(1.0);
    expect(eagle.riderLift).toBeLessThan(1.4);
  });

  it('双翼保持左右对称，飞行时振翅更快，转向产生侧倾', () => {
    const hover = new EagleMount();
    hover.setMounted(true);
    hover.update(0.6, false, 0);
    const hoverWing = hover['wingR'].rotation.z;
    hover.update(0.1, false, 0);
    const hoverDelta = Math.abs(hover['wingR'].rotation.z - hoverWing);

    const flying = new EagleMount();
    flying.setMounted(true);
    flying.update(0.6, true, 0);
    expect(flying['wingL'].rotation.z).toBeCloseTo(-flying['wingR'].rotation.z, 6);
    expect(flying['tipL'].rotation.z).toBeCloseTo(-flying['tipR'].rotation.z, 6);
    const flyWing = flying['wingR'].rotation.z;
    flying.update(0.1, true, 0);
    expect(Math.abs(flying['wingR'].rotation.z - flyWing)).toBeGreaterThan(hoverDelta);
    expect(flying['root'].scale.x).toBeCloseTo(flying['root'].scale.y, 6);

    const straight = new EagleMount();
    straight.setMounted(true);
    straight.update(1, false, 0);
    flying.update(0.5, false, 0.3);
    expect(flying['body'].rotation.z).toBeLessThan(-0.05);
    expect(Math.abs(straight['body'].rotation.z)).toBeLessThan(0.05);
  });

  it('落地有下降过程，受击或死亡时立即收起', () => {
    const eagle = new EagleMount();
    eagle.setMounted(true);
    eagle.update(0.5, false, 0);
    const airborne = eagle.riderLift;
    eagle.setMounted(false);
    eagle.update(0.1, false, 0);
    expect(eagle.visible).toBe(true);
    expect(eagle.riderLift).toBeLessThan(airborne);
    for (let i = 0; i < 5; i++) eagle.update(0.1, false, 0);
    expect(eagle.visible).toBe(false);
    expect(eagle.root.visible).toBe(false);
    expect(eagle.riderLift).toBe(0);

    eagle.setMounted(true);
    eagle.update(0.2, false, 0);
    expect(eagle.visible).toBe(true);
    eagle.hideImmediate();
    expect(eagle.visible).toBe(false);
    expect(eagle.root.visible).toBe(false);
    expect(eagle.riderLift).toBe(0);
  });

  it('背包右键按骑乘状态切换召唤与收回文案，倒地时不可用', () => {
    const bag: Bag = { gold: 0, slots: [{ item: 'eagle_mount', count: 1 }] };
    const actions = (mounted: boolean, alive = true) => itemContextActions({
      bag, gear: {}, item: 'eagle_mount', alive, canUse: false, canUseReason: '生命已满', trading: false, mounted,
    }).find(action => action.id === 'use');
    expect(actions(false)).toMatchObject({ label: '召唤飞鹰', enabled: true });
    expect(actions(true)).toMatchObject({ label: '收回飞鹰', enabled: true });
    expect(actions(true, false)).toMatchObject({ label: '收回飞鹰', enabled: false, reason: '倒地时不能使用' });
  });
});
