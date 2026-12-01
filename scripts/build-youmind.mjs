// 解析 YouMind 完整库（ai-image-prompts-skill 的 references/*.json）：
//  - 输出 data/upstream/youmind-featured.json（每分类 ≤300 条，供主索引）
//  - 输出 out/youmind/<slug>.json（每分类完整索引，format: 1）
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const dir = new URL('../data/upstream/youmind/', import.meta.url);
const format = await import(new URL('../data/recipe-format.mjs', import.meta.url).href);

const manifest = JSON.parse(readFileSync(new URL('manifest.json', dir), 'utf8'));
const CAT = {
  'profile-avatar': { dsh: 'photo', zh: '头像', en: 'Profile / Avatar' },
  'social-media-post': { dsh: 'editorial', zh: '社交媒体图文', en: 'Social Media Post' },
  'infographic-edu-visual': { dsh: 'infographic', zh: '信息图/教育', en: 'Infographic / Edu Visual' },
  'youtube-thumbnail': { dsh: 'editorial', zh: 'YouTube 封面', en: 'YouTube Thumbnail' },
  'comic-storyboard': { dsh: 'comic', zh: '漫画/分镜', en: 'Comic / Storyboard' },
  'product-marketing': { dsh: 'product', zh: '产品营销', en: 'Product Marketing' },
  'ecommerce-main-image': { dsh: 'product', zh: '电商主图', en: 'E-commerce Main Image' },
  'game-asset': { dsh: '3d', zh: '游戏素材', en: 'Game Asset' },
  'poster-flyer': { dsh: 'editorial', zh: '海报/传单', en: 'Poster / Flyer' },
  'app-web-design': { dsh: 'editorial', zh: 'App/网页设计', en: 'App / Web Design' },
  others: { dsh: 'illustration', zh: '未分类', en: 'Uncategorized' },
};

const sizeFromRatio = (s) => {
  const r = String(s ?? '').toLowerCase().replace(/\s/g, '');
  if (r === '1:1' || r === 'square') return '1024x1024';
  if (['16:9', '4:3', '3:2', '21:9', '2:1', '1.85:1'].includes(r)) return '1536x1024';
  if (['9:16', '3:4', '2:3', '4:5', '1:2'].includes(r)) return '1024x1536';
  return 'auto';
};

function convertArgs(prompt) {
  const defs = {};
  const names = [];
  const out = String(prompt).replace(/\{argument\s+name="([^"]+)"(?:\s+default="([^"]*)")?\s*\}/g, (whole, rawName, def) => {
    const name = String(rawName).trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 32);
    if (!/^[a-z][a-z0-9_]{0,31}$/.test(name)) return whole;
    if (!defs[name]) {
      if (names.length >= 8) return whole;
      names.push(name);
      defs[name] = { label: { en: String(rawName).trim() }, default: String(def ?? '') };
    }
    return `{{${name}}}`;
  });
  return { prompt: out, slotDefs: defs };
}

const all = [];
const SAFE_SLUG = /^[a-z0-9-]{1,64}$/;
const SAFE_FILE = /^[a-z0-9-]{1,64}\.json$/;
for (const c of manifest.categories) {
  // 上游 manifest 不可信：slug/file 只允许安全字符，且必须留在 youmind 目录内
  if (!SAFE_SLUG.test(String(c.slug ?? '')) || !SAFE_FILE.test(String(c.file ?? ''))) {
    throw new Error(`unsafe manifest category: ${JSON.stringify({ slug: c.slug, file: c.file })}`);
  }
  const fileUrl = new URL(c.file, dir);
  if (!fileUrl.href.startsWith(dir.href)) {
    throw new Error(`manifest file escapes data dir: ${c.file}`);
  }
  const arr = JSON.parse(readFileSync(fileUrl, 'utf8'));
  const cat = CAT[c.slug] ?? { dsh: 'illustration', zh: c.title, en: c.title };
  for (const p of arr) {
    if (!p || !p.content) continue;
    const conv = convertArgs(p.content);
    const ratio = (/(\d+:\d+)\s*$/.exec(String(p.content).trim()) ?? [])[1] || '';
    const media = Array.isArray(p.sourceMedia) ? p.sourceMedia.find((u) => /^https:\/\//i.test(u)) : '';
    all.push({
      id: `youmind:${c.slug}:${p.id}`,
      yid: Number(p.id) || 0,
      categorySlug: c.slug,
      sourceId: 'youmind-ai-image-prompts',
      title: p.title || '',
      prompt: conv.prompt,
      description: String(p.description || '').slice(0, 240),
      coverUrl: media || '',
      referenceImageUrls: [],
      needsRef: Boolean(p.needReferenceImages),
      slotDefs: conv.slotDefs,
      tags: [c.slug, cat.en].filter(Boolean),
      author: 'YouMind',
      sourceUrl: 'https://youmind.com',
      imageModel: '',
      createdAt: '',
      sizeHint: sizeFromRatio(ratio),
      category: cat.dsh,
    });
  }
}

// 每分类精选 ≤300：无需参考图的优先，再按 id 倒序（较新）
const groups = new Map();
for (const it of all) {
  if (!groups.has(it.categorySlug)) groups.set(it.categorySlug, []);
  groups.get(it.categorySlug).push(it);
}
const featured = [];
for (const arr of groups.values()) {
  arr.sort((a, b) => (Number(a.needsRef) - Number(b.needsRef)) || (b.yid - a.yid));
  featured.push(...arr.slice(0, 300));
}

writeFileSync(new URL('youmind-featured.json', dir), JSON.stringify(featured, null, 2));

// 每分类完整索引
mkdirSync(new URL('../out/youmind/', import.meta.url), { recursive: true });
const report = [];
for (const [slug, arr] of groups) {
  const cat = CAT[slug] ?? { zh: slug, en: slug };
  const recipes = [];
  for (const it of arr) {
    try {
      recipes.push(format.normalizeRecipe({
        id: `ymd-${it.yid}`,
        title: it.title,
        summary: it.description,
        category: it.category,
        tags: it.tags,
        inputs: it.needsRef ? [{ name: 'image1', label: { zh: '参考图', en: 'Reference image' } }] : [],
        slots: Object.entries(it.slotDefs || {}).map(([name, d]) => ({ name, label: d.label, default: d.default })),
        prompt: it.prompt,
        params: { size: it.sizeHint },
        source: { repo: 'YouMind-OpenLab/ai-image-prompts-skill', url: it.sourceUrl, license: 'MIT', author: 'YouMind' },
        author: 'YouMind',
        cover: it.coverUrl,
      }));
    } catch (e) {
      console.error(slug, it.id, e.message);
    }
  }
  // jsDelivr 单文件上限 20MB，超出就拆分
  const LIMIT = 18 * 1024 * 1024;
  const chunks = [];
  let cur = [];
  let size = 0;
  for (const r of recipes) {
    const s = Buffer.byteLength(JSON.stringify(r)) + 2;
    if (cur.length && size + s > LIMIT) { chunks.push(cur); cur = []; size = 0; }
    cur.push(r); size += s;
  }
  if (cur.length) chunks.push(cur);

  chunks.forEach((chunk, i) => {
    const suffix = chunks.length > 1 ? `-${i + 1}` : '';
    const part = chunks.length > 1 ? ` (${i + 1}/${chunks.length})` : '';
    const body = JSON.stringify({
      format: 1,
      title: { zh: `YouMind · ${cat.zh}${part}`, en: `YouMind · ${cat.en}${part}` },
      updatedAt: new Date().toISOString(),
      recipes: chunk,
    });
    writeFileSync(new URL(`../out/youmind/youmind-${slug}${suffix}.json`, import.meta.url), body);
    report.push({ slug, file: `youmind-${slug}${suffix}.json`, recipes: chunk.length, bytes: Buffer.byteLength(body) });
  });
}

writeFileSync(new URL('../out/youmind/manifest.json', import.meta.url), JSON.stringify(report, null, 2));
console.log(JSON.stringify({ total: all.length, featured: featured.length, files: report }, null, 2));
