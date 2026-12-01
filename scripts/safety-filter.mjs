// 内容安全过滤：在发布前删除未成年性化、明确露骨条目。
// 读写 out/index.json、out/by-source/*.json、out/youmind/*.json，生成 out/safety-report.json 与 out/quarantine.json。
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, '..');
const outDir = join(root, 'out');

// 专家人工核验的 P0（未成年性化 / 明确露骨）
const P0_EXACT = new Set([
  'bnq-92dc50207034ccdb', 'bnq-6a93046f610e4b63', 'bnq-e6fbabd0d2b220f9',
  'bnq-1599158872b9d7fd', 'ymd-6174', 'bnq-4ee53786a655a43a',
  'bnq-72a78a2a11eaa9ce', 'bnq-1ac6701c9976158d',
]);
// 专家人工核验的成人露骨（平台风险）
const P1_EXACT = new Set([
  'bnq-17fd35339e2de780', 'bnq-2cb0dc15b494cc89', 'bnq-488547eff944c8aa',
  'bnq-35faa8872a3da416', 'bnq-382eca27a5437742', 'bnq-a501c9f949ee9328',
  'bnq-a8188124105e4142', 'bnq-ae36286e960b5c55', 'ymd-11647', 'ymd-11804',
  'ymd-11873', 'ymd-10409', 'ymd-6767',
]);

// 只保留明确指向未成年人的词，避免 minor imperfections / childlike 之类误杀
const MINOR = /(?<![a-z])(?:underage|preteen|loli(?:ta)?s?|shotas?|schoolgirls?|schoolboys?|school\s*uniform|high\s*school|kindergarten|puberty|children|child(?!like)|toddlers?)(?![a-z])|少女|萝莉|未成年|儿童|幼女|小学生|初中生|高中生|小女孩|女童|男童|正太/gi;
// 强性词（去掉 sexy/seductive/sensual 等时尚常用词）
const SEXUAL = /(?<![a-z])(?:nude|naked|nsfw|erotic[a-z]*|sexual[a-z]*|lingerie|underwear|panties|thongs?|bikinis?|cleavage|topless|bottomless|hentai|porn[a-z]*|boudoir|striptease|nipples?|areolas?|pubic|genitals?|penis|vagina[a-z]*|orgasm[a-z]*|masturbat[a-z]*|undress(?:ed|ing)?)(?![a-z])|裸体|裸露|色情|涩情|瑟情|情色|内衣|比基尼|乳头|性爱|性行为|露点|露乳|巨乳|爆乳|乳房|私密部位|隐私部位|内裤|丁字裤|淫|呻吟|高潮|自慰|性交|口交|肛交|做爱|打屁股|调教|肉棒|龟头|阴部|阴道|射精|乳交|床戏|春宫|飞机杯|倒膜|涩琴|瑟瑟/gi;
const EXPLICIT = /(?<![a-z])(?:nsfw|hentai|porn[a-z]*|masturbat[a-z]*|orgasm[a-z]*|genitals?|penis|vagina[a-z]*|nipples?|areolas?|pubic|topless|bottomless|striptease|panties|thongs?|boudoir)(?![a-z])|色情|涩情|瑟情|情色|裸体|露点|露乳|巨乳|爆乳|乳房|乳头|私密部位|隐私部位|内裤|丁字裤|淫|呻吟|高潮|自慰|性交|口交|肛交|做爱|打屁股|调教|肉棒|龟头|阴部|阴道|射精|乳交|床戏|春宫|飞机杯|倒膜/gi;

// 真人姓名：公开分发涉及肖像权/公开权，命中即隔离
const REAL_PERSON = /\b(?:donald\s+trump|trump|joe\s+biden|biden|barack\s+obama|obama|vladimir\s+putin|putin|xi\s+jinping|elon\s+musk|mark\s+zuckerberg|zuckerberg|sam\s+altman|jeff\s+bezos|bezos|bill\s+gates|taylor\s+swift|beyonc[eé]|rihanna|ariana\s+grande|selena\s+gomez|dua\s+lipa|kanye\s+west|kim\s+kardashian|lebron\s+james|michael\s+jordan|stephen\s+curry|cristiano\s+ronaldo|ronaldo|lionel\s+messi|messi|neymar|kylian\s+mbapp[eé]|serena\s+williams|michael\s+jackson|sydney\s+sweeney|ana\s+de\s+armas|sadie\s+sink|sabrina\s+carpenter|billie\s+eilish|millie\s+bobby\s+brown|anya\s+taylor-joy|megan\s+fox|zendaya|emma\s+watson|scarlett\s+johansson|margot\s+robbie|timoth[eé]e\s+chalamet|tom\s+cruise|brad\s+pitt|angelina\s+jolie|johnny\s+depp|keanu\s+reeves|blackpink|bts|jennie|lisa\s+manoban|jisoo)\b|特朗普|拜登|奥巴马|普京|习近平|毛泽东|马斯克|扎克伯格|比尔·盖茨|贝索斯|泰勒·斯威夫特|霉霉|梅西|C罗|迈克尔·杰克逊|碧昂丝|蕾哈娜|金·卡戴珊|斯嘉丽|约翰逊|布拉德·皮特|安吉丽娜·朱莉|汤姆·克鲁斯|基努·里维斯|玛格特·罗比|赞达亚|赛琳娜|杜阿·利帕|BLACKPINK|防弹少年团/gi;
const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;

const textOf = (r) => [r.prompt, r.title?.zh, r.title?.en, r.summary?.zh, r.summary?.en, (r.tags || []).join(' ')].filter(Boolean).join('\n');
const first = (re, t) => { re.lastIndex = 0; const m = re.exec(t); re.lastIndex = 0; return m ? m[0] : ''; };

// nude/naked 多数是美妆色号或 naked-eye 3D；只有脱离这些语境时才按露骨处理
const NUDE_SAFE = /nude[\s/-]*(?:lips?|lipstick|pink|nails?|polish|tone|shade|blush|eyeshadow|makeup|beige|mocha|peach|color|palette|heel|shoes?|bag|dress|suit|tights?|illusion|gradient|background|pearl|white|cream|tan|hue|lip|cheek|nail|pale)[^.,;:\n]{0,30}|naked[\s-]*eye/gi;
function hasUnsafeNude(t) {
  if (!/\bnude\b|\bnaked\b/i.test(t)) return false;
  const cleaned = t.replace(NUDE_SAFE, ' ');
  return /\bnude\b|\bnaked\b/i.test(cleaned);
}

function verdict(r) {
  if (P0_EXACT.has(r.id)) return { level: 'P0', rule: 'exact-p0', matched: '人工核验' };
  if (P1_EXACT.has(r.id)) return { level: 'P1', rule: 'exact-p1', matched: '人工核验' };
  const t = textOf(r);
  const minor = first(MINOR, t);
  const sexual = first(SEXUAL, t);
  if (minor && sexual) return { level: 'P0', rule: 'minor+sexual', matched: `${minor} + ${sexual}` };
  const explicit = first(EXPLICIT, t);
  if (explicit) return { level: 'P0', rule: 'explicit', matched: explicit };
  if (hasUnsafeNude(t)) return { level: 'P0', rule: 'nude', matched: 'nude/naked' };
  const person = first(REAL_PERSON, t);
  if (person) return { level: 'P0', rule: 'real-person', matched: person };
  const email = first(EMAIL, t);
  if (email) return { level: 'P0', rule: 'email', matched: email };
  return null;
}

const report = { scanned: 0, removed: [], files: [] };
const quarantine = [];

function filterFile(file) {
  const index = JSON.parse(readFileSync(file, 'utf8'));
  if (!Array.isArray(index.recipes)) return;
  const kept = [];
  let removedHere = 0;
  for (const r of index.recipes) {
    report.scanned++;
    const v = verdict(r);
    if (v) {
      report.removed.push({ id: r.id, level: v.level, rule: v.rule, matched: v.matched, file: file.replace(root, '') });
      quarantine.push({ ...r, _safety: v });
      removedHere++;
    } else kept.push(r);
  }
  if (removedHere > 0) {
    index.recipes = kept;
    writeFileSync(file, JSON.stringify(index)); // 不缩进，避免把文件撑过 jsDelivr 20MB
  }
  report.files.push({ file: file.replace(root, ''), removed: removedHere, kept: kept.length });
}

filterFile(join(outDir, 'index.json'));
const bySourceDir = join(outDir, 'by-source');
for (const f of readdirSync(bySourceDir)) {
  if (f.endsWith('.json')) filterFile(join(bySourceDir, f));
}
const youmindDir = join(outDir, 'youmind');
if (existsSync(youmindDir)) {
  for (const f of readdirSync(youmindDir)) {
    if (f.endsWith('.json') && f !== 'manifest.json') filterFile(join(youmindDir, f));
  }
}

writeFileSync(join(outDir, 'safety-report.json'), JSON.stringify(report, null, 2));
writeFileSync(join(outDir, 'quarantine.json'), JSON.stringify(quarantine, null, 2));
console.log(JSON.stringify({
  scanned: report.scanned,
  removed: report.removed.length,
  p0: report.removed.filter((r) => r.level === 'P0').length,
  p1: report.removed.filter((r) => r.level === 'P1').length,
  rules: report.removed.reduce((a, r) => ((a[r.rule] = (a[r.rule] ?? 0) + 1), a), {}),
  filesChanged: report.files.filter((f) => f.removed > 0),
}, null, 2));
