import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { HERO_NAMES } from '../../analytics/data/hero-data';

import { AWAKEN_HERO_NAMES } from './awaken-heroes';

describe('AWAKEN_HERO_NAMES', () => {
  it('与网站觉醒数据的英雄一致', () => {
    const webConfig = readFileSync(join(__dirname, '../../../../web/config/awaken.ts'), 'utf8');
    const webHeroNames = [...webConfig.matchAll(/heroName: '(\w+)'/g)].map((match) => match[1]);

    expect(AWAKEN_HERO_NAMES).toEqual(webHeroNames);
  });

  it('都是已知英雄且不重复', () => {
    expect(AWAKEN_HERO_NAMES.filter((name) => !HERO_NAMES.includes(name))).toEqual([]);
    expect(new Set(AWAKEN_HERO_NAMES).size).toBe(AWAKEN_HERO_NAMES.length);
  });
});
