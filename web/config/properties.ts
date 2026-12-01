/**
 * 属性表照抄游戏，改游戏数值时这里要一起改：
 * game/content/panorama/scripts/custom_game/battlepass.js 的 Player_Property_List（名称、数值、消耗）
 * game/src/vscripts/modules/property/property_controller.ts 的 limitPropertyNames（生效方式）
 */

/** 所有属性的最高等级 */
export const PROPERTY_MAX_LEVEL = 8;

/**
 * 属性在游戏里生效的方式：
 * instant 英雄 1 级就拿到全部数值，scaling 英雄每 2 级解锁 1 级，skill 额外技能点每 4 级 1 个
 */
export type PropertyGroup = 'instant' | 'scaling' | 'skill';

/** 分组在页面上的顺序 */
export const PROPERTY_GROUPS: PropertyGroup[] = ['instant', 'scaling', 'skill'];

export interface PropertyDef {
  /** 接口收发用的属性名 */
  name: string;
  group: PropertyGroup;
  valuePerLevel: number;
  /** 按一次 + 升几级，也就是消耗几点属性点：多数属性 1，额外技能点 2，一次升满的四条 8 */
  levelPerStep: number;
  /**
   * 进度条画几格。多数属性一格一级；额外技能点两级换一个技能点，按技能点数画四格；
   * 一次升满的四条仍画八格，好让它和别的属性看起来是一排，不是另一种东西。
   */
  barCells: number;
  unit?: string;
  /** 数值前面带 +，纯增益的属性用它，百分比类不用 */
  signed?: boolean;
  /** `public/icons/property/` 下的图标文件名，不含扩展名 */
  icon: string;
  /** 图标边框、进度格与数值的起始色，逐级往更亮的邻近色过渡 */
  color: string;
}

export const PROPERTY_LIST: PropertyDef[] = [
  {
    name: 'property_cooldown_percentage',
    icon: 'cd',
    color: '#68d3db',
    group: 'instant',
    valuePerLevel: 4,
    levelPerStep: 1,
    barCells: 8,
    unit: '%',
  },
  {
    name: 'property_movespeed_bonus_constant',
    icon: 'move',
    color: '#5bc5ac',
    group: 'instant',
    valuePerLevel: 25,
    levelPerStep: 1,
    barCells: 8,
    signed: true,
  },
  {
    name: 'property_bonus_vision',
    icon: 'vision',
    color: '#e9bd48',
    group: 'instant',
    valuePerLevel: 50,
    levelPerStep: 1,
    barCells: 8,
    signed: true,
  },
  {
    name: 'property_aoe_bonus_constant_stacking',
    icon: 'aoe',
    color: '#ec983c',
    group: 'instant',
    valuePerLevel: 15,
    levelPerStep: 1,
    barCells: 8,
    signed: true,
  },
  {
    name: 'property_health_regen_percentage',
    icon: 'hpregen',
    color: '#bb453b',
    group: 'instant',
    valuePerLevel: 0.3,
    levelPerStep: 1,
    barCells: 8,
    unit: '%',
  },
  {
    name: 'property_mana_regen_total_percentage',
    icon: 'mpregen',
    color: '#4c8bd7',
    group: 'instant',
    valuePerLevel: 0.3,
    levelPerStep: 1,
    barCells: 8,
    unit: '%',
  },
  {
    name: 'property_ignore_movespeed_limit',
    icon: 'mslimit',
    color: '#62cfcd',
    group: 'instant',
    valuePerLevel: 0.125,
    levelPerStep: 8,
    barCells: 8,
  },
  {
    name: 'property_cannot_miss',
    icon: 'truestrike',
    color: '#f1973c',
    group: 'instant',
    valuePerLevel: 0.125,
    levelPerStep: 8,
    barCells: 8,
  },
  {
    name: 'property_flying',
    icon: 'flying',
    color: '#68aae1',
    group: 'instant',
    valuePerLevel: 0.125,
    levelPerStep: 8,
    barCells: 8,
  },
  {
    name: 'property_slow_immune',
    icon: 'slowimmune',
    color: '#62bbc7',
    group: 'instant',
    valuePerLevel: 0.125,
    levelPerStep: 8,
    barCells: 8,
  },

  {
    name: 'property_cast_range_bonus_stacking',
    icon: 'castrange',
    color: '#a266d0',
    group: 'scaling',
    valuePerLevel: 25,
    levelPerStep: 1,
    barCells: 8,
    signed: true,
  },
  {
    name: 'property_spell_amplify_percentage',
    icon: 'amp',
    color: '#d566d4',
    group: 'scaling',
    valuePerLevel: 5,
    levelPerStep: 1,
    barCells: 8,
    unit: '%',
  },
  {
    name: 'property_status_resistance_stacking',
    icon: 'statusres',
    color: '#db9662',
    group: 'scaling',
    valuePerLevel: 4,
    levelPerStep: 1,
    barCells: 8,
    unit: '%',
  },
  {
    name: 'property_evasion_constant',
    icon: 'evasion',
    color: '#6a9e55',
    group: 'scaling',
    valuePerLevel: 4,
    levelPerStep: 1,
    barCells: 8,
    unit: '%',
  },
  {
    name: 'property_magical_resistance_bonus',
    icon: 'magicres',
    color: '#715cc0',
    group: 'scaling',
    valuePerLevel: 4,
    levelPerStep: 1,
    barCells: 8,
    unit: '%',
  },
  {
    name: 'property_incoming_damage_percentage',
    icon: 'dmgreduce',
    color: '#587ca6',
    group: 'scaling',
    valuePerLevel: 4,
    levelPerStep: 1,
    barCells: 8,
    unit: '%',
  },
  {
    name: 'property_attack_range_bonus',
    icon: 'atkrange',
    color: '#dda14e',
    group: 'scaling',
    valuePerLevel: 25,
    levelPerStep: 1,
    barCells: 8,
    signed: true,
  },
  {
    name: 'property_physical_armor_bonus',
    icon: 'armor',
    color: '#557caa',
    group: 'scaling',
    valuePerLevel: 5,
    levelPerStep: 1,
    barCells: 8,
    signed: true,
  },
  {
    name: 'property_preattack_bonus_damage',
    icon: 'atk',
    color: '#e96c49',
    group: 'scaling',
    valuePerLevel: 15,
    levelPerStep: 1,
    barCells: 8,
    signed: true,
  },
  {
    name: 'property_attackspeed_bonus_constant',
    icon: 'atkspeed',
    color: '#eac342',
    group: 'scaling',
    valuePerLevel: 15,
    levelPerStep: 1,
    barCells: 8,
    signed: true,
  },
  {
    name: 'property_stats_strength_bonus',
    icon: 'str',
    color: '#e8524e',
    group: 'scaling',
    valuePerLevel: 10,
    levelPerStep: 1,
    barCells: 8,
    signed: true,
  },
  {
    name: 'property_stats_agility_bonus',
    icon: 'agi',
    color: '#74bf5c',
    group: 'scaling',
    valuePerLevel: 10,
    levelPerStep: 1,
    barCells: 8,
    signed: true,
  },
  {
    name: 'property_stats_intellect_bonus',
    icon: 'int',
    color: '#5b97d8',
    group: 'scaling',
    valuePerLevel: 15,
    levelPerStep: 1,
    barCells: 8,
    signed: true,
  },
  {
    name: 'property_lifesteal',
    icon: 'lifesteal',
    color: '#dd4d5f',
    group: 'scaling',
    valuePerLevel: 10,
    levelPerStep: 1,
    barCells: 8,
    unit: '%',
  },
  {
    name: 'property_spell_lifesteal',
    icon: 'spelllifesteal',
    color: '#c84576',
    group: 'scaling',
    valuePerLevel: 8,
    levelPerStep: 1,
    barCells: 8,
    unit: '%',
  },

  {
    name: 'property_skill_points_bonus',
    icon: 'skillpoint',
    color: '#e5bc48',
    group: 'skill',
    valuePerLevel: 0.5,
    levelPerStep: 2,
    barCells: 4,
    signed: true,
  },
];

/** 一次就升到满级的四条，没有中间档位，界面上只显示获取与否 */
export function isOneShot(def: PropertyDef): boolean {
  return def.levelPerStep === PROPERTY_MAX_LEVEL;
}

/** 属性等级换算成进度条上的格数 */
export function cellsFilled(def: PropertyDef, level: number): number {
  return Math.round((level * def.barCells) / PROPERTY_MAX_LEVEL);
}

/** 进度条上一格对应几级 */
export function levelsPerCell(def: PropertyDef): number {
  return PROPERTY_MAX_LEVEL / def.barCells;
}

/**
 * 属性等级对应的数值文案。
 * 小数只留一位，否则 0.3 每级乘出来会是 0.8999999999999999。
 */
export function formatPropertyValue(def: PropertyDef, level: number): string {
  const raw = def.valuePerLevel * level;
  const value = Number.isInteger(raw) ? String(raw) : raw.toFixed(1);
  return `${def.signed ? '+' : ''}${value}${def.unit ?? ''}`;
}

function hexToHsl(hex: string): [number, number, number] {
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  let h = 0;
  let s = 0;
  if (d) {
    s = d / (1 - Math.abs(2 * l - 1));
    if (max === r) {
      h = ((g - b) / d + 6) % 6;
    } else if (max === g) {
      h = (b - r) / d + 2;
    } else {
      h = (r - g) / d + 4;
    }
    h *= 60;
  }
  return [h, s, l];
}

function hslToHex(h: number, s: number, l: number): string {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = l - c / 2;
  const sector = Math.floor(h / 60) % 6;
  const [r, g, b] = [
    [c, x, 0],
    [x, c, 0],
    [0, c, x],
    [0, x, c],
    [x, 0, c],
    [c, 0, x],
  ][sector]!;
  return `#${[r, g, b]
    .map((value) =>
      Math.round((value + m) * 255)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
}

/**
 * 八档颜色：第 1 档是主色，第 8 档色相朝更亮的邻近色偏 38 度（青蓝区间反向偏）、明度抬高，中间逐档过渡。
 * 加得越多颜色越亮，进度格与数值都按它取色。
 */
export function levelColors(def: PropertyDef): string[] {
  const [h, s, l] = hexToHsl(def.color);
  const direction = h >= 150 && h < 260 ? -1 : 1;
  const hueEnd = h + direction * 38;
  const lightEnd = Math.min(0.76, l + 0.15);
  return Array.from({ length: PROPERTY_MAX_LEVEL }, (_, index) => {
    if (index === 0) {
      return def.color;
    }
    const t = index / (PROPERTY_MAX_LEVEL - 1);
    return hslToHex((((h + (hueEnd - h) * t) % 360) + 360) % 360, s, l + (lightEnd - l) * t);
  });
}

/** 第 cell 格（从 0 数）的颜色 */
export function cellColor(def: PropertyDef, cell: number): string {
  return levelColors(def)[Math.round(((cell + 1) * PROPERTY_MAX_LEVEL) / def.barCells) - 1]!;
}

/** 数值文字的颜色：随等级从偏白的浅色过渡到该等级的进度色，`mix` 是被混入的底色 */
export function valueColor(def: PropertyDef, level: number, mix: string): string {
  const k = Math.max(1, Math.min(PROPERTY_MAX_LEVEL, level));
  const percent = Math.round(20 + (80 * k) / PROPERTY_MAX_LEVEL);
  return `color-mix(in srgb, ${levelColors(def)[k - 1]} ${percent}%, ${mix})`;
}
