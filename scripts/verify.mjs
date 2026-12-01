// 用官方 normalizeRecipe 校验生成的索引（只读，不改文件）。
// 用法：node verify.mjs <recipe-format.mjs> <index.json>
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const [, , formatPath, indexPath] = process.argv;
const format = await import(pathToFileURL(formatPath).href);
const index = JSON.parse(readFileSync(indexPath, 'utf8'));

const problems = [];
const ids = new Set();
let changed = 0;

if (index.format !== 1) problems.push('format is not 1');
if (!index.title?.zh && !index.title?.en) problems.push('index has no title');
if (!Array.isArray(index.recipes)) problems.push('recipes is not an array');

for (const raw of index.recipes ?? []) {
  let normalized;
  try {
    normalized = format.normalizeRecipe(raw);
  } catch (e) {
    problems.push(`${raw?.id ?? '(no id)'}: ${e.message}`);
    continue;
  }
  if (ids.has(normalized.id)) problems.push(`${normalized.id}: duplicate id`);
  ids.add(normalized.id);
  if (JSON.stringify(normalized) !== JSON.stringify(raw)) changed++;
  if (!format.CATEGORIES.includes(raw.category)) problems.push(`${raw.id}: bad category ${raw.category}`);
  if (!['1024x1024', '1536x1024', '1024x1536', 'auto'].includes(raw.params?.size)) problems.push(`${raw.id}: bad size ${raw.params?.size}`);
  if ((raw.tags ?? []).length > 6) problems.push(`${raw.id}: too many tags`);
  if ((raw.slots ?? []).length > 8) problems.push(`${raw.id}: too many slots`);
}

console.log(JSON.stringify({
  recipes: index.recipes?.length ?? 0,
  uniqueIds: ids.size,
  normalizedUnchanged: (index.recipes?.length ?? 0) - changed,
  changedAfterNormalize: changed,
  problems: problems.slice(0, 30),
  problemCount: problems.length,
}, null, 2));

// 校验失败必须让流水线失败，而不是只打印
if (problems.length > 0) process.exitCode = 1;
if ((index.recipes?.length ?? 0) === 0) {
  console.error('empty index: refusing to publish');
  process.exitCode = 1;
}
