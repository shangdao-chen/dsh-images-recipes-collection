// 生成两套可直接上传的发布包：
//  public/  只含许可清晰、无链接、无品牌/工作室/真人点名的条目（可公开）
//  private/ 全量 2667 条（仅自用/内网）
import { readFileSync, writeFileSync, mkdirSync, cpSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const index = JSON.parse(readFileSync(join(root, 'out', 'index.json'), 'utf8'));

// 公开发布白名单：许可明确且权利链相对清晰的来源。
// 排除：yxh（无许可）、ymd（YouMind 平台条款/大规模抓取待确认）、dwp/gf（仅 README 声明 MIT，无 LICENSE）。
const LICENSED = new Set(['ffg', 'agi', 'a4o', 'ymg', 'ymn', 'zln', 'jz', 'pct', 'bnq', 'rvl', 'nbpt']);
const URL_RE = /https?:\/\/|www\./i;
const BRAND = /\b(pixar|disney|ghibli|marvel|nintendo|pok[eé]mon|mario|zelda|harry potter|star wars|batman|superman|spider-?man|mickey mouse|hello kitty|sanrio|lego|nike|adidas|coca-?cola|iphone|samsung|tesla|ferrari|lamborghini|gucci|louis vuitton|chanel|supreme|mcdonald'?s|barbie|peppa pig|minecraft|fortnite|genshin|one piece|naruto|dragon ball|sailor moon|taylor swift|elon musk|messi|ronaldo|michael jackson|hayao miyazaki|tim burton|wes anderson|banksy|yayoi kusama|van gogh|monet|picasso)\b/i;

const groups = {
  ffg: { file: 'freestylefly-gpt-image-2', title: { zh: 'Freestylefly GPT Image 2', en: 'Freestylefly GPT Image 2' }, license: 'MIT' },
  agi: { file: 'awesome-gpt-image', title: { zh: 'Awesome GPT Image', en: 'Awesome GPT Image' }, license: 'MIT' },
  a4o: { file: 'awesome-gpt4o-image-prompts', title: { zh: 'Awesome GPT-4o Image Prompts', en: 'Awesome GPT-4o Image Prompts' }, license: 'MIT' },
  ymg: { file: 'youmind-gpt-image-2', title: { zh: 'YouMind GPT Image 2', en: 'YouMind GPT Image 2' }, license: 'CC BY 4.0' },
  ymn: { file: 'youmind-nano-banana-pro', title: { zh: 'YouMind Nano Banana Pro', en: 'YouMind Nano Banana Pro' }, license: 'CC BY 4.0' },
  zln: { file: 'zerolu-nanobanana-pro', title: { zh: 'Awesome Nano Banana Pro', en: 'Awesome Nano Banana Pro' }, license: 'MIT / CC BY 4.0（上游冲突）' },
  jz: { file: 'jamez-gpt4o-images', title: { zh: 'Awesome GPT4o Images', en: 'Awesome GPT4o Images' }, license: 'CC BY 4.0（有 NOTICE 例外）' },
  pct: { file: 'picotrex-nano-banana', title: { zh: 'Awesome Nano Banana Images', en: 'Awesome Nano Banana Images' }, license: 'Apache-2.0' },
  bnq: { file: 'banana-prompt-quicker', title: { zh: 'Banana Prompt Quicker', en: 'Banana Prompt Quicker' }, license: 'MIT' },
  rvl: { file: 'reviral-gpt-image-prompts', title: { zh: 'Reviral GPT Image Prompts', en: 'Reviral GPT Image Prompts' }, license: 'MIT' },
  nbpt: { file: 'nano-banana-prompts-pt', title: { zh: 'Nano Banana Prompts', en: 'Nano Banana Prompts' }, license: 'MIT' },
};

const pub = [];
const dropped = { unlicensed: 0, url: 0, brand: 0 };
for (const r of index.recipes) {
  const prefix = String(r.id).split('-')[0];
  if (!LICENSED.has(prefix)) { dropped.unlicensed++; continue; }
  if (URL_RE.test(r.prompt)) { dropped.url++; continue; }
  if (BRAND.test(r.prompt)) { dropped.brand++; continue; }
  pub.push(r);
}

const publicDir = join(root, 'publish', 'public');
const privateDir = join(root, 'publish', 'private');
rmSync(join(publicDir, 'by-source'), { recursive: true, force: true });
rmSync(join(privateDir, 'by-source'), { recursive: true, force: true });
mkdirSync(join(publicDir, 'by-source'), { recursive: true });
mkdirSync(join(privateDir, 'by-source'), { recursive: true });

const publicIndex = {
  format: 1,
  title: { zh: 'DSH Images 公开合集（许可清晰源）', en: 'DSH Images public collection (permissive sources)' },
  updatedAt: index.updatedAt,
  recipes: pub,
};
writeFileSync(join(publicDir, 'index.json'), JSON.stringify(publicIndex, null, 2));

const pubGroups = new Map();
for (const r of pub) {
  const prefix = String(r.id).split('-')[0];
  if (!pubGroups.has(prefix)) pubGroups.set(prefix, []);
  pubGroups.get(prefix).push(r);
}
for (const [prefix, recipes] of pubGroups) {
  const g = groups[prefix];
  writeFileSync(join(publicDir, 'by-source', `${g.file}.json`), JSON.stringify({
    format: 1, title: g.title, updatedAt: index.updatedAt, recipes,
  }, null, 2));
}

// private：直接复制全量产物
writeFileSync(join(privateDir, 'index.json'), JSON.stringify(index, null, 2));
cpSync(join(root, 'out', 'by-source'), join(privateDir, 'by-source'), { recursive: true });

const groupRows = Object.entries(groups).map(([p, g]) => {
  const n = pub.filter((r) => String(r.id).split('-')[0] === p).length;
  return { prefix: p, file: `${g.file}.json`, recipes: n, license: g.license };
});

writeFileSync(join(root, 'publish', 'stats.json'), JSON.stringify({
  public: pub.length,
  private: index.recipes.length,
  dropped,
  groups: groupRows,
}, null, 2));
console.log(JSON.stringify({ public: pub.length, private: index.recipes.length, dropped, groups: groupRows }, null, 2));
