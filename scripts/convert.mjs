// 把 yukkcat/image-prompts 的标准化提示词数据集（schema v1）
// 转成 dsh-images 的「玩法索引」格式（format: 1）。
// 规则对照 kadaliao/dsh-images-recipes 的 scripts/recipe-format.mjs（已人工核对，未执行下载的脚本）。
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const dataDir = join(root, 'data', 'upstream');
const outDir = join(root, 'out');
mkdirSync(outDir, { recursive: true });

const prompts = JSON.parse(readFileSync(join(dataDir, 'prompts.json'), 'utf8'));
const manifest = JSON.parse(readFileSync(join(dataDir, 'manifest.json'), 'utf8'));
const sourceById = new Map(manifest.sources.map((s) => [s.id, s]));

// 第二个源：yuxiaohui78/gpt4o-image-prompts 的 data/prompts.json（1050 条，双语 prompt）
const yxh = JSON.parse(readFileSync(join(dataDir, 'yuxiaohui-prompts.json'), 'utf8'));
const yxhItems = (Array.isArray(yxh.items) ? yxh.items : []).map((it) => ({
  id: `yuxiaohui:${it.slug ?? it.id}`,
  sourceId: 'yuxiaohui-gpt4o-image-prompts',
  title: it.title,
  prompt: Array.isArray(it.prompts) ? it.prompts[0] ?? '' : '',
  description: Array.isArray(it.prompts) && it.prompts[1] ? String(it.prompts[1]).slice(0, 240) : '',
  coverUrl: Array.isArray(it.images) && it.images[0]
    ? `https://cdn.jsdelivr.net/gh/yuxiaohui78/gpt4o-image-prompts@master/${it.images[0]}`
    : '',
  referenceImageUrls: [],
  tags: it.model ? [it.model] : [],
  author: it.source && typeof it.source === 'object' ? it.source.name ?? '' : '',
  sourceUrl: it.source && typeof it.source === 'object' && it.source.url
    ? it.source.url
    : 'https://github.com/yuxiaohui78/gpt4o-image-prompts',
  imageModel: it.model ?? '',
  createdAt: '',
}));
sourceById.set('yuxiaohui-gpt4o-image-prompts', {
  id: 'yuxiaohui-gpt4o-image-prompts',
  name: 'Yuxiaohui GPT4o Image Prompts',
  homepage: 'https://github.com/yuxiaohui78/gpt4o-image-prompts',
  count: yxhItems.length,
});

// 额外来源（由 build-extra.mjs 解析成统一中间结构）
const extraItems = JSON.parse(readFileSync(join(dataDir, 'extra-normalized.json'), 'utf8'));
const extraSources = {
  'reviral-gpt-image-prompts': { name: 'Reviral GPT Image Prompts', homepage: 'https://github.com/Reviral-ai/gpt-image-prompts' },
  'gaofeng-gpt-image-prompts': { name: 'Awesome GPT Image Prompts', homepage: 'https://github.com/gaofeng0828/awesome-gpt-image-prompts' },
  'nano-banana-prompts-pt': { name: 'Nano Banana Prompts', homepage: 'https://github.com/erujt71i1lx/nano-banana-prompts-pt' },
  'zerolu-nanobanana-pro': { name: 'Awesome Nano Banana Pro', homepage: 'https://github.com/ZeroLu/awesome-nanobanana-pro' },
  'jamez-gpt4o-images': { name: 'Awesome GPT4o Images', homepage: 'https://github.com/jamez-bondos/awesome-gpt4o-images' },
  'picotrex-nano-banana': { name: 'Awesome Nano Banana Images', homepage: 'https://github.com/PicoTrex/Awesome-Nano-Banana-images' },
};
for (const [id, s] of Object.entries(extraSources)) sourceById.set(id, { id, ...s });

// YouMind 完整库的精选子集（本地构建时存在；公开流水线不下载，缺失即跳过）
let youmindItems = [];
try {
  youmindItems = JSON.parse(readFileSync(join(dataDir, 'youmind', 'youmind-featured.json'), 'utf8'));
} catch {
  youmindItems = [];
}
sourceById.set('youmind-ai-image-prompts', {
  id: 'youmind-ai-image-prompts',
  name: 'YouMind AI Image Prompts',
  homepage: 'https://github.com/YouMind-OpenLab/ai-image-prompts-skill',
  count: youmindItems.length,
});

const allPrompts = [...prompts, ...yxhItems, ...extraItems, ...youmindItems];

const CATEGORIES = ['photo', 'handdrawn', 'editorial', 'infographic', '3d', 'sticker', 'illustration', 'product', 'comic'];
const SIZES = ['1024x1024', '1536x1024', '1024x1536', 'auto'];
const LIMITS = { id: 48, title: 60, summary: 240, prompt: 8000, label: 60, value: 400, tag: 24, tags: 6, slots: 8, inputs: 6, url: 600, author: 80, license: 40, repo: 120 };
const SLOT_RE = /\{\{\s*([A-Za-z][A-Za-z0-9_]{0,31})\s*\}\}/g;
const ID_RE = /^[a-z0-9][a-z0-9-]{0,47}$/;
const CJK_RE = /[぀-ヿ㐀-鿿가-힯]/;

const SHORT = {
  'banana-prompt-quicker': 'bnq',
  'davidwu-gpt-image2-prompts': 'dwp',
  'freestylefly-gpt-image-2': 'ffg',
  'awesome-gpt-image': 'agi',
  'awesome-gpt4o-image-prompts': 'a4o',
  'youmind-gpt-image-2': 'ymg',
  'youmind-nano-banana-pro': 'ymn',
  'yuxiaohui-gpt4o-image-prompts': 'yxh',
  'reviral-gpt-image-prompts': 'rvl',
  'gaofeng-gpt-image-prompts': 'gf',
  'nano-banana-prompts-pt': 'nbpt',
  'zerolu-nanobanana-pro': 'zln',
  'jamez-gpt4o-images': 'jz',
  'picotrex-nano-banana': 'pct',
  'youmind-ai-image-prompts': 'ymd',
};
const LICENSE = {
  'freestylefly-gpt-image-2': 'MIT',
  'awesome-gpt-image': 'MIT',
  'awesome-gpt4o-image-prompts': 'CC BY 4.0',
  'youmind-gpt-image-2': 'CC BY 4.0',
  'youmind-nano-banana-pro': 'CC BY 4.0',
  'zerolu-nanobanana-pro': 'CC BY 4.0',
  'jamez-gpt4o-images': 'CC BY 4.0',
  'picotrex-nano-banana': 'CC BY 4.0',
  'youmind-ai-image-prompts': 'MIT',
};

const str = (v, max) => (typeof v === 'string' ? v.replace(/\r\n?/g, '\n').trim().slice(0, max) : typeof v === 'number' && Number.isFinite(v) ? String(v).slice(0, max) : '');
const localized = (v, max) => {
  if (typeof v === 'string') {
    const s = str(v, max);
    return s === '' ? {} : CJK_RE.test(s) ? { zh: s } : { en: s };
  }
  const out = {};
  if (v && typeof v === 'object') for (const lang of ['zh', 'en']) {
    const s = str(v[lang], max);
    if (s !== '') out[lang] = s;
  }
  return out;
};
const slugify = (text) => String(text ?? '')
  .toLowerCase()
  .normalize('NFKD')
  .replace(/[̀-ͯ]/g, '')
  .replace(/[^a-z0-9]+/g, '-')
  .replace(/^-+|-+$/g, '')
  .slice(0, 40)
  .replace(/-+$/, '');
const slotsOf = (prompt) => {
  const names = [];
  for (const m of String(prompt ?? '').matchAll(SLOT_RE)) if (!names.includes(m[1])) names.push(m[1]);
  return names;
};
const httpsUrl = (v) => {
  const s = str(v, LIMITS.url);
  if (!/^https:\/\//i.test(s)) return '';
  try { return new URL(s).href; } catch { return ''; }
};
const coverRef = (v) => {
  const s = str(v, LIMITS.url);
  if (s === '') return '';
  if (/^https:\/\//i.test(s)) {
    // GitHub camo 代理的签名链接已确定失效，直接丢弃
    if (/^https:\/\/camo\.githubusercontent\.com\//i.test(s)) return '';
    return httpsUrl(s);
  }
  if (/^[A-Za-z0-9._/-]+$/.test(s) && !s.split('/').includes('..') && !s.startsWith('/')) return s;
  return '';
};
// 国内访问 raw.githubusercontent 不稳，能镜像的封面改走 jsDelivr
const mirrorCover = (u) => {
  const m = /^https:\/\/raw\.githubusercontent\.com\/([^/]+)\/([^/]+)\/([^/]+)\/(.+)$/i.exec(String(u ?? ''));
  return m ? `https://cdn.jsdelivr.net/gh/${m[1]}/${m[2]}@${m[3]}/${m[4]}` : u;
};
const titleFrom = (prompt) => {
  const s = String(prompt ?? '').replace(/\s+/g, ' ').trim();
  const clause = s.split(/[，。,.:：;；!?！？\n]/)[0] || s;
  if (CJK_RE.test(clause.replace(/^[\s"'“‘(（【\[]+/, '').charAt(0))) return clause.slice(0, 16);
  const words = clause.split(' ').slice(0, 6).join(' ');
  return words.length > 40 ? `${words.slice(0, 39)}…` : words;
};

const CAT_RULES = [
  [/信息图|infographic|图表|知识卡|知识图|diagram|chart|数据可视化/, 'infographic'],
  [/漫画|comic|manga|连环画|条漫|四格|日漫/, 'comic'],
  [/贴纸|表情包|sticker|emoji|动图|gif|动画帧/, 'sticker'],
  [/3d|手办|盲盒|立体|figurine|isometric|毛绒|粘土/, '3d'],
  [/产品|电商|产品图|product|e-?commerce|mockup|主图|详情图|包装|包装设计/, 'product'],
  [/海报|poster|杂志|封面|cover|editorial|杂志风|广告|横幅|banner/, 'editorial'],
  [/手绘|线稿|水彩|素描|sketch|hand-?drawn|watercolou?r|ink|钢笔|彩铅|油画|油画风/, 'handdrawn'],
  [/摄影|照片|photo|photoreal|portrait|film|35mm|写实|人像|街拍/, 'photo'],
  [/插画|illustration|illustrated|绘画|painting|artwork|绘本|卡通|动漫/, 'illustration'],
];
const inferCategory = (text) => {
  const t = String(text).toLowerCase();
  for (const [re, cat] of CAT_RULES) if (re.test(t)) return cat;
  return 'illustration';
};

const seenPrompts = new Set();
const seenIds = new Set();
const recipes = [];
const stats = { total: allPrompts.length, noPrompt: 0, noTitle: 0, dupPrompt: 0, kept: 0, slots: 0, inputs: 0, covers: 0, noCover: 0, bySource: {}, byCategory: {} };

for (const p of allPrompts) {
  const sourceId = str(p.sourceId, 80);
  const src = sourceById.get(sourceId) ?? {};
  const prompt = str(p.prompt, LIMITS.prompt);
  if (prompt === '') { stats.noPrompt++; continue; }
  const promptKey = createHash('sha1').update(prompt).digest('hex');
  if (seenPrompts.has(promptKey)) { stats.dupPrompt++; continue; }
  seenPrompts.add(promptKey);

  const title = localized(p.title, LIMITS.title);
  if (!title.zh && !title.en) {
    const t = titleFrom(prompt);
    if (t) Object.assign(title, CJK_RE.test(t) ? { zh: t } : { en: t });
    else { stats.noTitle++; continue; }
  }

  const desc = str(p.description, LIMITS.summary);
  const summary = localized(desc || prompt.slice(0, LIMITS.summary), LIMITS.summary);

  const rawId = String(p.id ?? '').split(':').pop();
  const short = SHORT[sourceId] ?? slugify(sourceId).slice(0, 3) ?? 'src';
  let id = `${short}-${slugify(rawId).slice(0, 20)}`;
  if (!ID_RE.test(id) || id.length > LIMITS.id) id = slugify(`${short}-${promptKey.slice(0, 8)}`);
  let n = 2;
  while (seenIds.has(id)) { id = `${slugify(`${short}-${rawId}`).slice(0, 42)}-${n++}`; }
  seenIds.add(id);

  const names = slotsOf(prompt).slice(0, LIMITS.slots);
  const defs = p.slotDefs && typeof p.slotDefs === 'object' ? p.slotDefs : {};
  const slots = names.map((name) => {
    const d = defs[name] || {};
    const label = localized(d.label, LIMITS.label);
    return {
      name,
      label: label.zh || label.en ? label : { en: name.replace(/_/g, ' ') },
      default: str(d.default, LIMITS.value),
    };
  });

  const refs = Array.isArray(p.referenceImageUrls) ? p.referenceImageUrls.filter((u) => httpsUrl(u)) : [];
  const inputs = refs.length > 0 || p.needsRef === true
    ? [{ name: 'image1', label: { zh: '参考图', en: 'Reference image' } }]
    : [];

  const category = CATEGORIES.includes(str(p.category, 16))
    ? str(p.category, 16)
    : inferCategory(`${str(p.title, 200)} ${(p.tags ?? []).join(' ')} ${str(p.description, 300)} ${prompt.slice(0, 600)}`);

  const tags = [...new Set((Array.isArray(p.tags) ? p.tags : []).map((t) => str(t, LIMITS.tag).toLowerCase()).filter(Boolean))].slice(0, LIMITS.tags);

  const recipe = {
    id,
    title,
    summary,
    category,
    tags,
    inputs,
    slots,
    prompt,
    params: { size: SIZES.includes(str(p.sizeHint, 16)) ? str(p.sizeHint, 16) : 'auto' },
  };

  const source = {};
  const homepage = str(src.homepage, LIMITS.url);
  const repoMatch = /github\.com\/([^/\s]+)\/([^/\s#?]+)/.exec(homepage);
  if (repoMatch) source.repo = `${repoMatch[1]}/${repoMatch[2]}`;
  const url = httpsUrl(p.sourceUrl) || httpsUrl(homepage);
  if (url) source.url = url;
  if (LICENSE[sourceId]) source.license = LICENSE[sourceId];
  const author = str(p.author, LIMITS.author) || str(src.name, LIMITS.author);
  if (author) source.author = author;
  if (Object.keys(source).length > 0) recipe.source = source;
  if (author) recipe.author = author;

  const cover = coverRef(mirrorCover(p.coverUrl));
  if (cover) { recipe.cover = cover; stats.covers++; } else stats.noCover++;

  const tested = str(p.imageModel, 60);
  if (tested) recipe.tested = [tested];

  const created = Date.parse(p.createdAt);
  if (Number.isFinite(created) && created > 0) recipe.createdAt = created;

  recipes.push(recipe);
  stats.kept++;
  stats.bySource[sourceId] = (stats.bySource[sourceId] ?? 0) + 1;
  stats.byCategory[category] = (stats.byCategory[category] ?? 0) + 1;
  if (slots.length) stats.slots++;
  if (inputs.length) stats.inputs++;
}

const index = {
  format: 1,
  title: { zh: 'DSH Images 社区合集（第三方提示词库）', en: 'DSH Images community collection (third-party prompt libraries)' },
  updatedAt: new Date().toISOString(),
  recipes,
};

const body = JSON.stringify(index, null, 2);
writeFileSync(join(outDir, 'index.json'), body);
writeFileSync(join(outDir, 'summary.json'), JSON.stringify(stats, null, 2));
console.log(JSON.stringify(stats, null, 2));
console.log('bytes:', Buffer.byteLength(body));
console.log('recipes:', recipes.length);
