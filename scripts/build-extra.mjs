// 解析 6 个额外来源，统一成与 yukkcat prompts.json 相同的中间结构。
// 输出 data/upstream/extra-normalized.json，由 convert.mjs 合并。
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const base = new URL('../data/upstream/extra/', import.meta.url);
const readJson = (f) => JSON.parse(readFileSync(new URL(f, base), 'utf8'));
const readMd = (f) => readFileSync(new URL(f, base), 'utf8');

const STOP = new Set(['ai', 'api', 'url', 'json', 'html', 'css', 'pdf', 'usd', 'id', 'hd', '4k', '8k', 'jpg', 'png', 'http', 'https', 'note', 'example', 'image', 'source', 'link', 'output', 'input', 'style']);
const BLANK_LIMIT = 8;

function convertBlanks(prompt, kind) {
  const map = new Map();
  const order = [];
  const re = kind === 'brace'
    ? /\{([A-Za-z][A-Za-z0-9 _/-]{0,30})\}(?!\()/g
    : /\[([A-Za-z][A-Za-z0-9 _/-]{0,30})\](?!\()/g;
  const out = String(prompt).replace(re, (whole, inner) => {
    const t = String(inner).trim().replace(/\s+/g, ' ');
    if (!t || t.length > 30) return whole;
    if (STOP.has(t.toLowerCase())) return whole;
    const name = t.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 32);
    if (!/^[a-z][a-z0-9_]{0,31}$/.test(name)) return whole;
    if (map.has(name) && map.get(name) !== t) return whole;
    if (!map.has(name)) {
      if (order.length >= BLANK_LIMIT) return whole;
      map.set(name, t);
      order.push(name);
    }
    return `{{${name}}}`;
  });
  return { prompt: out, blanks: order.length };
}

const sizeFromRatio = (s) => {
  const r = String(s ?? '').toLowerCase().replace(/\s/g, '');
  if (r === '1:1' || r === 'square') return '1024x1024';
  if (['16:9', '4:3', '3:2', '21:9', '2:1', '1.85:1'].includes(r)) return '1536x1024';
  if (['9:16', '3:4', '2:3', '4:5', '1:2'].includes(r)) return '1024x1536';
  return 'auto';
};

const firstCodeBlock = (body) => {
  const m = /```[^\n]*\n([\s\S]*?)```/.exec(body);
  return m ? m[1].trim() : '';
};
const firstImg = (body) => {
  const m = /<img[^>]+src="([^"]+)"/i.exec(body) || /!\[[^\]]*\]\(([^)]+)\)/.exec(body);
  return m ? m[1] : '';
};
const firstSourceLink = (body) => {
  const m = /\[Source Link\]\((https?:\/\/[^)]+)\)/.exec(body) || /\*Source:\s*\[[^\]]*\]\((https?:\/\/[^)]+)\)\*/i.exec(body);
  return m ? m[1] : '';
};
const jsdelivr = (owner, repo, path) => `https://cdn.jsdelivr.net/gh/${owner}/${repo}@main/${String(path).replace(/^\/+/, '')}`;

const items = [];

// --- Reviral：prompt_template + [FRUIT] 占位符 ---
for (const r of readJson('reviral-prompts.json')) {
  if (!r || !r.prompt_template || r.duplicate_of) continue;
  const conv = convertBlanks(r.prompt_template, 'bracket');
  items.push({
    id: `extra:reviral-gpt-image-prompts:${r.slug}`,
    sourceId: 'reviral-gpt-image-prompts',
    title: r.title_en || '',
    prompt: conv.prompt,
    description: String(r.prompt_example || '').slice(0, 240),
    coverUrl: r.image_url || '',
    referenceImageUrls: [],
    needsRef: Boolean(r.needs_reference),
    tags: [...(Array.isArray(r.styles) ? r.styles : []), ...(Array.isArray(r.scenes) ? r.scenes : []), r.category_slug].filter(Boolean).slice(0, 6),
    author: '',
    sourceUrl: 'https://github.com/Reviral-ai/gpt-image-prompts',
    imageModel: '',
    createdAt: '',
    sizeHint: sizeFromRatio(r.aspect),
  });
}

// --- gaofeng：17 条精选案例 ---
for (const c of readJson('gaofeng-cases.json').cases ?? []) {
  items.push({
    id: `extra:gaofeng-gpt-image-prompts:case-${c.id}`,
    sourceId: 'gaofeng-gpt-image-prompts',
    title: c.title || '',
    prompt: c.prompt || '',
    description: c.promptPreview || '',
    coverUrl: c.image ? jsdelivr('gaofeng0828', 'awesome-gpt-image-prompts', c.image) : '',
    referenceImageUrls: [],
    needsRef: false,
    tags: Array.isArray(c.tags) ? c.tags : [],
    author: c.sourceLabel || '',
    sourceUrl: c.sourceUrl || c.githubUrl || '',
    imageModel: '',
    createdAt: '',
    sizeHint: 'auto',
  });
}

// --- nano-banana-prompts-pt：8 条英文模板 ---
for (const p of readJson('nbp-pt-prompts.json')) {
  if (!p || !p.prompt) continue;
  items.push({
    id: `extra:nano-banana-prompts-pt:${p.slug}`,
    sourceId: 'nano-banana-prompts-pt',
    title: String(p.slug || '').replace(/^\d+-/, '').replace(/-/g, ' '),
    prompt: p.prompt,
    description: p.category || '',
    coverUrl: '',
    referenceImageUrls: [],
    needsRef: false,
    tags: [p.category, p.model].filter(Boolean),
    author: '',
    sourceUrl: 'https://github.com/erujt71i1lx/nano-banana-prompts-pt',
    imageModel: p.model || '',
    createdAt: '',
    sizeHint: sizeFromRatio(p.size),
  });
}

// --- ZeroLu Markdown ---
{
  const md = readMd('zerolu.md');
  const blocks = md.split(/^###\s+/m).slice(1);
  for (const block of blocks) {
    const nl = block.indexOf('\n');
    const head = nl === -1 ? block : block.slice(0, nl);
    const body = nl === -1 ? '' : block.slice(nl + 1);
    const m = /^(\d+(?:\.\d+)*\.?)\s+(.+)$/.exec(head.trim());
    if (!m) continue;
    const prompt = firstCodeBlock(body);
    if (!prompt) continue;
    const conv = convertBlanks(prompt, 'bracket');
    const source = firstSourceLink(body);
    const author = (/\*Source:\s*\[@([^\]]+)\]/i.exec(body) ?? [])[1] || '';
    items.push({
      id: `extra:zerolu-nanobanana-pro:${m[1].replace(/\.$/, '').replace(/\./g, '-')}`,
      sourceId: 'zerolu-nanobanana-pro',
      title: m[2].trim(),
      prompt: conv.prompt,
      description: '',
      coverUrl: firstImg(body),
      referenceImageUrls: [],
      needsRef: /reference image|uploaded image/i.test(prompt),
      tags: ['nano-banana-pro'],
      author,
      sourceUrl: source,
      imageModel: 'nano-banana-pro',
      createdAt: '',
      sizeHint: 'auto',
    });
  }
}

// --- jamez-bondos Markdown ---
{
  const md = readMd('jamez.md');
  const blocks = md.split(/^###\s+/m).slice(1);
  for (const block of blocks) {
    const nl = block.indexOf('\n');
    const head = nl === -1 ? block : block.slice(0, nl);
    const body = nl === -1 ? '' : block.slice(nl + 1);
    const m = /^Case\s+(\d+):\s*(.*?)(?:\s*\(by\s+\[@([^\]]+)\]\([^)]*\)\))?\s*$/.exec(head.trim());
    if (!m) continue;
    const prompt = firstCodeBlock(body);
    if (!prompt) continue;
    const conv = convertBlanks(prompt, 'bracket');
    const img = firstImg(body);
    items.push({
      id: `extra:jamez-gpt4o-images:case-${m[1]}`,
      sourceId: 'jamez-gpt4o-images',
      title: m[2].trim(),
      prompt: conv.prompt,
      description: '',
      coverUrl: img && !/^https?:/i.test(img) ? jsdelivr('jamez-bondos', 'awesome-gpt4o-images', img) : img,
      referenceImageUrls: [],
      needsRef: false,
      tags: ['gpt-4o'],
      author: m[3] || '',
      sourceUrl: firstSourceLink(body),
      imageModel: 'gpt-4o',
      createdAt: '',
      sizeHint: 'auto',
    });
  }
}

// --- PicoTrex Markdown ---
{
  const md = readMd('picotrex.md');
  const blocks = md.split(/^###\s+/m).slice(1);
  for (const block of blocks) {
    const nl = block.indexOf('\n');
    const head = nl === -1 ? block : block.slice(0, nl);
    const body = nl === -1 ? '' : block.slice(nl + 1);
    const m = /^Example\s+(\d+):\s*(?:\[([^\]]+)\]\(([^)]+)\)|(.*?))(?:\s*\(by\s+\[@([^\]]+)\]\([^)]*\)\))?\s*$/.exec(head.trim());
    if (!m) continue;
    const prompt = firstCodeBlock(body);
    if (!prompt) continue;
    const conv = convertBlanks(prompt, 'brace');
    const img = firstImg(body);
    items.push({
      id: `extra:picotrex-nano-banana:example-${m[1]}`,
      sourceId: 'picotrex-nano-banana',
      title: (m[2] || m[4] || `Example ${m[1]}`).trim(),
      prompt: conv.prompt,
      description: '',
      coverUrl: img && !/^https?:/i.test(img) ? jsdelivr('PicoTrex', 'Awesome-Nano-Banana-images', img) : img,
      referenceImageUrls: [],
      needsRef: /\*\*Input:/i.test(body),
      tags: ['nano-banana'],
      author: m[5] || '',
      sourceUrl: m[3] || '',
      imageModel: 'nano-banana',
      createdAt: '',
      sizeHint: 'auto',
    });
  }
}

writeFileSync(new URL('../extra-normalized.json', base), JSON.stringify(items, null, 2));
const by = {};
for (const it of items) by[it.sourceId] = (by[it.sourceId] ?? 0) + 1;
console.log(JSON.stringify({ total: items.length, by }, null, 2));
