import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import * as prettier from 'prettier';

const OUT = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../api/src/player-hero-awakening/data/awaken-heroes.ts',
);

/** 生成 API 抽选候选用的可觉醒英雄名单，与网站觉醒数据出自同一份来源 */
export async function writeApiAwakenHeroes(heroNames) {
  const content = `// 本文件由 web/scripts/awaken-sync.mjs 生成，不要手改。

export const AWAKEN_HERO_NAMES: readonly string[] = [
${heroNames.map((name) => `  '${name}',`).join('\n')}
];
`;
  const next = await prettier.format(content, {
    ...(await prettier.resolveConfig(OUT)),
    filepath: OUT,
  });
  const changed = !fs.existsSync(OUT) || fs.readFileSync(OUT, 'utf8') !== next;
  fs.mkdirSync(path.dirname(OUT), { recursive: true });
  fs.writeFileSync(OUT, next);
  return changed;
}
