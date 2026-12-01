// 按来源把总索引拆成多个独立索引，方便分别订阅。
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const index = JSON.parse(readFileSync(join(root, 'out', 'index.json'), 'utf8'));
const outDir = join(root, 'out', 'by-source');
mkdirSync(outDir, { recursive: true });

const GROUPS = {
  bnq: { file: 'banana-prompt-quicker', title: { zh: 'Banana Prompt Quicker', en: 'Banana Prompt Quicker' } },
  dwp: { file: 'davidwu-gpt-image2-prompts', title: { zh: 'DavidWu GPT Image 2 Prompts', en: 'DavidWu GPT Image 2 Prompts' } },
  ffg: { file: 'freestylefly-gpt-image-2', title: { zh: 'Freestylefly GPT Image 2', en: 'Freestylefly GPT Image 2' } },
  agi: { file: 'awesome-gpt-image', title: { zh: 'Awesome GPT Image', en: 'Awesome GPT Image' } },
  a4o: { file: 'awesome-gpt4o-image-prompts', title: { zh: 'Awesome GPT-4o Image Prompts', en: 'Awesome GPT-4o Image Prompts' } },
  ymg: { file: 'youmind-gpt-image-2', title: { zh: 'YouMind GPT Image 2', en: 'YouMind GPT Image 2' } },
  ymn: { file: 'youmind-nano-banana-pro', title: { zh: 'YouMind Nano Banana Pro', en: 'YouMind Nano Banana Pro' } },
  yxh: { file: 'yuxiaohui-gpt4o-image-prompts', title: { zh: 'Yuxiaohui GPT4o Image Prompts', en: 'Yuxiaohui GPT4o Image Prompts' } },
  rvl: { file: 'reviral-gpt-image-prompts', title: { zh: 'Reviral GPT Image Prompts', en: 'Reviral GPT Image Prompts' } },
  gf: { file: 'gaofeng-gpt-image-prompts', title: { zh: 'Awesome GPT Image Prompts', en: 'Awesome GPT Image Prompts' } },
  nbpt: { file: 'nano-banana-prompts-pt', title: { zh: 'Nano Banana Prompts', en: 'Nano Banana Prompts' } },
  zln: { file: 'zerolu-nanobanana-pro', title: { zh: 'Awesome Nano Banana Pro', en: 'Awesome Nano Banana Pro' } },
  jz: { file: 'jamez-gpt4o-images', title: { zh: 'Awesome GPT4o Images', en: 'Awesome GPT4o Images' } },
  pct: { file: 'picotrex-nano-banana', title: { zh: 'Awesome Nano Banana Images', en: 'Awesome Nano Banana Images' } },
  ymd: { file: 'youmind-ai-image-prompts', title: { zh: 'YouMind AI Image Prompts（精选）', en: 'YouMind AI Image Prompts (featured)' } },
};

const groups = new Map();
const unknown = [];
for (const r of index.recipes) {
  const prefix = String(r.id).split('-')[0];
  if (!GROUPS[prefix]) { unknown.push(`${prefix}:${r.id}`); continue; }
  if (!groups.has(prefix)) groups.set(prefix, []);
  groups.get(prefix).push(r);
}

const manifest = [];
for (const [prefix, recipes] of groups) {
  const g = GROUPS[prefix];
  const body = JSON.stringify({
    format: 1,
    title: g.title,
    updatedAt: index.updatedAt,
    recipes,
  }, null, 2);
  writeFileSync(join(outDir, `${g.file}.json`), body);
  manifest.push({ file: `${g.file}.json`, prefix, recipes: recipes.length, bytes: Buffer.byteLength(body) });
}

writeFileSync(join(root, 'out', 'by-source', 'manifest.json'), JSON.stringify(manifest, null, 2));
console.log(JSON.stringify(manifest, null, 2));
if (unknown.length > 0) {
  console.error('unknown id prefixes, by-source would drop them:', unknown.slice(0, 20));
  process.exitCode = 1;
}
