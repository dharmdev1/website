// Vondu's brain: a small, fast search over the PUBLIC content only (site, projects, skills,
// experience, contact) plus the answers you add in the admin. No model download, no network.
// The same interface can later be backed by an embedding model without changing the chat UI.

const STOP = new Set('a an the is are was were be of to he his him her she they them does do did how can could what who whom whose which about with in on at for and or it its me my you your i we our this that these those tell please any there many much long year years where when has have had from as by if so than then too very just also not no yes'.split(' '));

export function tokenize(str) {
  return String(str ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9+#.\- ]/g, ' ')
    .split(/\s+/)
    .map((w) => w.replace(/^[.\-]+|[.\-]+$/g, ''))
    .filter((w) => w && !STOP.has(w))
    .map(stem);
}

function stem(w) {
  if (w.length > 5 && w.endsWith('ing')) return w.slice(0, -3);
  if (w.length > 4 && w.endsWith('es')) return w.slice(0, -2);
  if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss')) return w.slice(0, -1);
  return w;
}

const clean = (v) => String(v ?? '').replace(/\s+/g, ' ').trim();
const list = (v) => (Array.isArray(v) ? v : []);

// Turns the site's data files into small answerable pieces.
export function buildDocs(data) {
  const cfg = data.chat || {};
  const src = cfg.sources || {};
  const docs = [];
  const add = (doc) => { if (doc.answer) docs.push({ boost: 1, ...doc, tokens: tokenize(`${doc.title} ${doc.title} ${doc.keywords || ''} ${doc.answer}`) }); };

  // Answers written in the admin come first and count more.
  for (const a of list(cfg.answers)) {
    add({
      title: clean(a.title), answer: clean(a.answer), href: clean(a.href), linkLabel: clean(a.linkLabel),
      keywords: clean(a.keywords), boost: 1.5, custom: true,
    });
  }

  const site = data.site || {};
  const hero = site.hero || {};
  if (src.intro !== false) {
    const head = list(hero.headline).map((p) => clean(p.text)).join('');
    add({ title: 'About', answer: clean(`${hero.lead || ''}`), keywords: `about intro who ${head} ${list(hero.aiTags?.items).join(' ')}`, href: '#top', linkLabel: 'See intro' });
    if (list(hero.aiTags?.items).length) {
      add({ title: 'AI', answer: `Works with AI: ${list(hero.aiTags.items).join(', ')}.`, keywords: 'ai artificial intelligence llm', href: '#top', linkLabel: 'See intro' });
    }
  }
  if (src.skills !== false) {
    for (const g of list(data.skills?.groups)) {
      add({
        title: clean(g.title), answer: clean(`${g.blurb || ''} Tools and skills: ${list(g.items).join(', ')}.`),
        keywords: `${clean(g.title)} ${clean(g.role)} skills skill tools stack technologies ${list(g.items).join(' ')}`, href: '#skills', linkLabel: `See ${clean(g.title) || 'skills'}`,
      });
    }
  }
  if (src.projects !== false) {
    for (const p of list(data.projects?.items)) {
      add({
        title: clean(p.title), answer: clean(`${p.title}: ${p.summary || ''} ${p.result ? `Result: ${p.result}.` : ''}`),
        keywords: `project projects work built ${list(p.roles).join(' ')} ${clean(p.result)}`, href: '#work', linkLabel: 'See projects', group: 'project',
      });
    }
  }
  if (src.experience !== false) {
    for (const e of list(data.experience?.items)) {
      add({
        title: clean(e.title), answer: clean(`${e.title}${e.org ? ` at ${e.org}` : ''}${e.when ? ` (${e.when})` : ''}. ${e.text || ''}`),
        keywords: `experience career job role worked history ${clean(e.org)} ${clean(e.when)}`, href: '#experience', linkLabel: 'See experience',
      });
    }
  }
  if (src.contact !== false) {
    const c = data.contact || {};
    const where = list(c.links).map((l) => clean(l.label)).filter(Boolean);
    add({
      title: 'Contact', answer: clean(`${c.text || ''} ${c.email ? `Email: ${c.email}.` : ''} ${where.length ? `Also on ${where.join(', ')}.` : ''}`),
      keywords: `contact email reach message hire talk social links ${where.join(' ')} ${c.form?.enabled === false ? '' : 'form'}`, href: '#contact', linkLabel: 'Open contact',
    });
  }
  return docs;
}

export function createEngine(data) {
  const docs = buildDocs(data);
  const cfg = data.chat || {};

  // Synonym groups: every word in a group also searches for the others.
  const groups = list(cfg.synonyms).map((line) => String(line).split(',').flatMap((w) => tokenize(w)).filter(Boolean)).filter((g) => g.length > 1);
  const related = new Map();
  for (const g of groups) for (const w of g) related.set(w, new Set([...(related.get(w) || []), ...g]));

  const df = new Map();
  for (const d of docs) for (const t of new Set(d.tokens)) df.set(t, (df.get(t) || 0) + 1);
  const N = Math.max(1, docs.length);
  const idf = (t) => Math.log(1 + N / (1 + (df.get(t) || 0)));

  function search(question, max = 2) {
    const base = [...new Set(tokenize(question))];
    if (!base.length) return [];
    const scored = docs.map((d) => {
      const tf = new Map();
      for (const t of d.tokens) tf.set(t, (tf.get(t) || 0) + 1);
      let score = 0;
      for (const t of base) {
        let hit = tf.get(t) || 0;
        let w = 1;
        if (!hit && related.has(t)) {
          for (const r of related.get(t)) if (tf.has(r)) { hit = Math.max(hit, tf.get(r)); w = 0.6; }
        }
        if (!hit) {
          // loose prefix match for typos and word forms (min 4 letters)
          if (t.length >= 4) for (const k of tf.keys()) if (k.startsWith(t) || (k.length >= 4 && t.startsWith(k))) { hit = 1; w = 0.5; break; }
        }
        if (hit) score += idf(t) * w * (1 + Math.log(hit));
      }
      return { d, score: score * d.boost };
    }).filter((x) => x.score > 0.45).sort((a, b) => b.score - a.score);
    if (!scored.length) return [];
    const top = scored[0].score;
    return scored.filter((x) => x.score >= top * 0.7).slice(0, max).map((x) => x.d);
  }

  return { search, size: docs.length };
}
