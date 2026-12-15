// src/lib/search.ts  (مفيهوش imports سيرفر، فينفع يتستخدم في الواجهة كمان)
const AR_DIGITS = "٠١٢٣٤٥٦٧٨٩";
const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** يوحّد الكتابة: تشكيل، همزات، ى/ي، ة/ه، أرقام عربية، حروف صغيرة */
export function normalize(s: string): string {
  return s
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/[٠-٩]/g, (d) => String(AR_DIGITS.indexOf(d)))
    .trim();
}

export const tokenize = (s: string): string[] =>
  [...new Set(normalize(s).split(/[\s\-_.]+/).filter(Boolean))];

type CodeField = [field: string, mode: "upper" | "lower"];

/** الفلتر القديم (سيبناه لأي route تاني بيستخدمه) */
export function searchFilter(q: string | undefined, codeFields: CodeField[] = []) {
  const raw = (q ?? "").trim().slice(0, 60);
  const tokens = tokenize(raw).slice(0, 5);
  if (!tokens.length) return null;
  const byName = { nameTokens: { $all: tokens.map((t) => new RegExp(`^${escapeRegex(t)}`)) } };
  const byCode = codeFields.map(([field, mode]) => ({
    [field]: new RegExp(`^${escapeRegex(mode === "upper" ? raw.toUpperCase() : raw.toLowerCase())}`),
  }));
  return { $or: [byName, ...byCode] };
}

/* ------------------------------ البحث الذكي ------------------------------ */

export const fold = (s: string) => normalize(s).replace(/ؤ/g, "و").replace(/ئ/g, "ي");
export const words = (s: string) => fold(s).split(/[\s\-_./]+/).filter(Boolean);
/** "السيد" = "سيد" */
export const bare = (w: string) => (w.length > 3 && w.startsWith("ال") ? w.slice(2) : w);

/** مسافة التعديل (حرف ناقص / زايد / غلط / متبدّل) */
function distance(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) =>
    Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0))
  );
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  }
  return d[a.length][b.length];
}

function wordScore(token: string, word: string): number {
  const t = bare(token);
  const w = bare(word);
  if (t === w) return 100;
  if (w.startsWith(t) || word.startsWith(token)) return 80;
  if (t.length >= 2 && word.includes(t)) return 50;
  if (t.length >= 4) {
    const allowed = t.length >= 7 ? 2 : 1;
    if (Math.min(distance(t, w), distance(t, w.slice(0, t.length))) <= allowed) return 30;
  }
  return 0;
}

function nameScore(tokens: string[], name: string): number {
  const list = words(name);
  // "عبدالرحمن" تلاقي "عبد الرحمن" والعكس
  const joined = list.join("").includes(tokens.join("")) ? 60 : 0;
  let sum = 0;
  for (const t of tokens) {
    const best = Math.max(0, ...list.map((w, i) => {
      const s = wordScore(t, w);
      return s && i === 0 ? s + 10 : s;
    }));
    if (!best) return joined;
    sum += best;
  }
  return sum / tokens.length + joined;
}

export interface SearchDoc {
  name: string;
  other?: string; // ولي الأمر مثلاً (أولوية أقل)
  codes?: (string | undefined)[]; // كود / يوزر / تليفون
}

/** يرتّب العناصر حسب قوة التطابق ويشيل اللي مش مطابق */
export function rank<T>(items: T[], q: string, toDoc: (item: T) => SearchDoc): T[] {
  const tokens = words(q).slice(0, 5);
  if (!tokens.length) return items;
  const code = fold(q).replace(/\s+/g, "");

  const scored = items
    .map((item) => {
      const doc = toDoc(item);
      const byCode = code.length >= 3 && doc.codes?.some((c) => c && fold(c).replace(/\s+/g, "").includes(code));
      const score = Math.max(
        nameScore(tokens, doc.name),
        doc.other ? nameScore(tokens, doc.other) * 0.4 : 0,
        byCode ? 120 : 0
      );
      return { item, score, name: doc.name };
    })
    .filter((x) => x.score > 0);

  // لو فيه تطابق واضح، بنخفي التخمينات (الأخطاء الإملائية)
  const hasStrong = scored.some((x) => x.score >= 50);
  return scored
    .filter((x) => !hasStrong || x.score >= 50)
    .sort((a, b) => b.score - a.score || a.name.localeCompare(b.name, "ar"))
    .map((x) => x.item);
}