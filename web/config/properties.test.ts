import { describe, expect, it } from 'vitest';

import {
  PROPERTY_LIST,
  PROPERTY_MAX_LEVEL,
  cellColor,
  cellsFilled,
  formatPropertyValue,
  levelColors,
  valueColor,
  type PropertyDef,
} from './properties';

const find = (levelPerStep: number): PropertyDef => {
  const def = PROPERTY_LIST.find((item) => item.levelPerStep === levelPerStep);
  if (!def) {
    throw new Error(`no property with levelPerStep ${levelPerStep}`);
  }
  return def;
};

describe('cellsFilled', () => {
  it('额外技能点两级一格，其余一级一格', () => {
    expect(cellsFilled(find(1), 3)).toBe(3);
    expect(cellsFilled(find(2), 3)).toBe(2);
    expect(cellsFilled(find(2), PROPERTY_MAX_LEVEL)).toBe(4);
  });
});

describe('formatPropertyValue', () => {
  it('小数只留一位，带符号的属性前面补加号', () => {
    expect(formatPropertyValue(find(2), 3)).toBe('+1.5');
    expect(formatPropertyValue(PROPERTY_LIST[0]!, 5)).toBe('20%');
  });
});

describe('levelColors', () => {
  it('第一档是主色，共八档且逐档不同', () => {
    for (const def of PROPERTY_LIST) {
      const colors = levelColors(def);
      expect(colors).toHaveLength(PROPERTY_MAX_LEVEL);
      expect(colors[0]).toBe(def.color);
      expect(new Set(colors).size).toBe(PROPERTY_MAX_LEVEL);
      for (const color of colors) {
        expect(color).toMatch(/^#[0-9a-f]{6}$/);
      }
    }
  });

  it('按格数折算取色：四格的技能点第四格取第八档', () => {
    const skill = find(2);
    expect(cellColor(skill, 3)).toBe(levelColors(skill)[7]);
    expect(cellColor(skill, 0)).toBe(levelColors(skill)[1]);
    expect(cellColor(find(1), 0)).toBe(find(1).color);
  });
});

describe('valueColor', () => {
  it('等级越高主色占比越大，等级超出范围时夹在一到八之间', () => {
    const def = PROPERTY_LIST[0]!;
    expect(valueColor(def, 1, '#fff')).toContain('30%');
    expect(valueColor(def, 8, '#fff')).toContain('100%');
    expect(valueColor(def, 20, '#fff')).toBe(valueColor(def, 8, '#fff'));
  });
});
