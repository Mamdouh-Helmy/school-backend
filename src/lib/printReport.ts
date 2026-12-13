// src/lib/printReport.ts  (استبدال كامل) — تقارير PDF بهوية "كراسة المدرسة" بتاعة الـ landing
// نفس الـ API القديم (openReportWindow / renderReport / escapeHtml) + إضافات اختيارية:
//   sections[].bars   → أشرطة بيانية على شكل كشف الدرجات
//   options.stamp     → نص الختم (الافتراضي: "رسمي" / "OFFICIAL")
//   options.signatures→ صندوق توقيع المدير + ختم المدرسة (الافتراضي: true)
// متجاوب: موبايل (≤620px) وتابلت (≤860px) على الشاشة، وشكل الطباعة A4 ثابت
export type Tone = "good" | "warn" | "bad" | "info";
export type Cell = string | number | null | undefined | { text: string | number; tone?: Tone };

export interface ReportKpi {
  label: string;
  value: string | number;
  tone?: Tone;
}
export interface ReportTable {
  headers: string[];
  rows: Cell[][];
}
export interface ReportBar {
  label: string;
  value: number;
  /** القيمة القصوى للشريط (الافتراضي: أكبر قيمة في نفس القسم) */
  max?: number;
  /** النص المعروض جنب الشريط (الافتراضي: value) */
  display?: string;
  tone?: Tone;
}
export interface ReportSection {
  title?: string;
  note?: string;
  kpis?: ReportKpi[];
  bars?: ReportBar[];
  table?: ReportTable;
}
export interface ReportOptions {
  lang: "ar" | "en";
  title: string;
  subtitle?: string;
  schoolName?: string;
  meta?: { label: string; value: string }[];
  sections: ReportSection[];
  stamp?: string;
  signatures?: boolean;
}

export function escapeHtml(v: unknown): string {
  return String(v ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

const VIEWPORT = `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">`;

/** لازم تتنادى مباشرة من click handler (قبل أي await) عشان المتصفح ميمنعش النافذة */
export function openReportWindow(lang: "ar" | "en"): Window | null {
  const w = window.open("", "_blank");
  if (!w) return null;
  w.document.write(
    `<!doctype html><html lang="${lang}" dir="${lang === "ar" ? "rtl" : "ltr"}"><head><meta charset="utf-8">${VIEWPORT}<title>…</title>` +
      `<style>@keyframes b{0%,80%,100%{transform:translateY(0)}40%{transform:translateY(-10px)}}` +
      `i{width:12px;height:12px;border-radius:50%;background:#ffc43c;border:2px solid #07173d;display:inline-block;margin:0 4px;animation:b 1s infinite ease-in-out}` +
      `i:nth-child(2){animation-delay:.15s}i:nth-child(3){animation-delay:.3s}</style></head>` +
      `<body style="font-family:Tahoma,Arial,sans-serif;display:grid;place-items:center;min-height:100vh;margin:0;color:#07173d;text-align:center;` +
      `background-color:#f6f0e3;background-image:repeating-linear-gradient(to bottom,transparent 0 31px,rgba(70,110,190,.17) 31px 32px)">` +
      `<div style="margin:16px;background:#fffdf6;border:1px solid #e0d5bb;border-top:4px solid #d94632;border-radius:16px;padding:28px 32px;box-shadow:0 20px 40px rgba(60,40,10,.18)">` +
      `<div style="margin-bottom:14px"><i></i><i></i><i></i></div><b>${lang === "ar" ? "جاري تجهيز التقرير..." : "Preparing report..."}</b></div></body></html>`
  );
  return w;
}

function cellHtml(c: Cell): string {
  if (c && typeof c === "object") {
    return `<span class="badge ${c.tone ?? "info"}">${escapeHtml(c.text)}</span>`;
  }
  const s = c === null || c === undefined || c === "" ? "—" : c;
  return escapeHtml(s);
}

/* ---------- helpers: hash + QR شكلي (زي QrMatrix في الـ landing) ---------- */
function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function qrSvg(seed: string, n = 13, px = 60): string {
  let h = hash(seed) || 1;
  const rnd = () => {
    h ^= h << 13; h >>>= 0;
    h ^= h >>> 17;
    h ^= h << 5; h >>>= 0;
    return h / 4294967296;
  };
  const finder = (x: number, y: number) =>
    (x < 3 && y < 3) || (x >= n - 3 && y < 3) || (x < 3 && y >= n - 3);
  const gap = (x: number, y: number) =>
    (x < 4 && y < 4) || (x >= n - 4 && y < 4) || (x < 4 && y >= n - 4);
  let d = "";
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      const on = finder(x, y) ? true : gap(x, y) ? false : rnd() > 0.52;
      if (on) d += `M${x} ${y}h1v1h-1z`;
    }
  }
  return `<svg viewBox="0 0 ${n} ${n}" width="${px}" height="${px}" shape-rendering="crispEdges" aria-hidden="true"><path d="${d}" fill="currentColor"/></svg>`;
}

const SQUIGGLE_SVG = `<svg viewBox="0 0 120 10" aria-hidden="true"><path d="M2 6C22 1 40 9 60 5s40-3 58 1" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round"/></svg>`;

const FONTS_URL =
  "https://fonts.googleapis.com/css2?family=Aref+Ruqaa:wght@400;700&family=Caveat:wght@500;700&family=El+Messiri:wght@500;600;700&family=Fraunces:opsz,wght@9..144,600;9..144,700&family=IBM+Plex+Sans+Arabic:wght@400;500;600;700&family=Plus+Jakarta+Sans:wght@500;600;700;800&display=swap";

const CSS = `
:root{
  --navy:#07173d; --navy2:#0a2259; --accent:#ffc43c; --accent-soft:#fff3cf; --hl:#ffe47e;
  --red:#d94632; --blue:#1b5cff; --paper:#f7f3e8; --card:#fff; --line:#e8e1cc; --line-strong:#d9cba8;
  --muted:#5b6b84; --ink2:#44526d; --paper-soft:#faf6ea; --m:1;
  --f-display:"Fraunces","Plus Jakarta Sans",Georgia,serif;
  --f-body:"Plus Jakarta Sans","Segoe UI",Tahoma,Arial,sans-serif;
  --f-hand:"Caveat","Comic Sans MS",cursive;
}
html[lang=ar]{
  --f-display:"El Messiri","IBM Plex Sans Arabic",Tahoma,serif;
  --f-body:"IBM Plex Sans Arabic","Segoe UI",Tahoma,Arial,sans-serif;
  --f-hand:"Aref Ruqaa","Caveat",serif;
}
html[dir=rtl]{--m:-1}
*{box-sizing:border-box}
html{-webkit-print-color-adjust:exact;print-color-adjust:exact;-webkit-text-size-adjust:100%;text-size-adjust:100%}
body{margin:0;font-family:var(--f-body);color:var(--navy);font-size:12px;line-height:1.65;background:#e4dfcf;font-variant-numeric:tabular-nums}

/* ---------- toolbar (شاشة بس) ---------- */
.toolbar{position:sticky;top:0;z-index:20;background:var(--navy);color:#fff;padding:10px 20px;display:flex;justify-content:space-between;align-items:center;gap:12px;font-size:13px;font-weight:600;box-shadow:0 4px 18px rgba(7,23,61,.3)}
.toolbar button{flex:none;display:inline-flex;align-items:center;justify-content:center;gap:8px;background:var(--accent);color:var(--navy);border:0;border-radius:999px;padding:8px 20px;font-weight:800;font-size:13px;font-family:inherit;cursor:pointer;transition:transform .15s,background .2s}
.toolbar button:hover{background:#f5b400}.toolbar button:active{transform:scale(.97)}

/* ---------- ورقة الكراسة: خطوط زرقا + حاشية حمرا ---------- */
.page{position:relative;max-width:210mm;margin:18px auto;background-color:#fffdf6;
  background-image:linear-gradient(rgba(217,70,50,.38),rgba(217,70,50,.38)),repeating-linear-gradient(to bottom,transparent 0 31px,rgba(70,110,190,.13) 31px 32px);
  background-repeat:no-repeat,repeat;background-size:2px 100%,auto;background-position:13mm 0,0 0;
  box-shadow:0 12px 40px rgba(60,40,10,.2);border-radius:4px}
html[dir=rtl] .page{background-position:calc(100% - 13mm) 0,0 0}
/* table-layout:fixed بيمنع المحتوى العريض إنه يمط الصفحة كلها */
table.sheet{width:100%;table-layout:fixed;border-collapse:collapse}
table.sheet>thead{display:table-header-group}
table.sheet>tfoot{display:table-footer-group}
table.sheet>tbody>tr{break-inside:auto}
table.sheet>thead>tr>td,table.sheet>tfoot>tr>td,table.sheet>tbody>tr>td{padding:0;border:0;background:none;vertical-align:top;font-weight:inherit}
.sp{height:9mm}
.in{padding-inline-start:21mm;padding-inline-end:12mm;counter-reset:sec}

/* ---------- الغلاف ---------- */
.cover{position:relative;display:grid;grid-template-columns:42mm minmax(0,1fr) 36mm;gap:7mm;align-items:start;margin:15mm 0 9mm;break-inside:avoid}
.cover>*{min-width:0}
.id{position:relative;padding:8mm 4mm 4mm;background:#fff;border:1px solid var(--line);border-top:4px solid var(--red);border-radius:12px;rotate:calc(-3deg*var(--m));box-shadow:0 10px 18px rgba(60,40,10,.16),0 2px 4px rgba(60,40,10,.1)}
.lanyard{position:absolute;top:-14mm;inset-inline-start:50%;translate:calc(-50%*var(--m)) 0;width:7mm;height:14mm;background:repeating-linear-gradient(135deg,#0a2259 0 8px,#1b5cff 8px 16px);border-radius:0 0 2px 2px;box-shadow:0 2px 4px rgba(0,0,0,.25)}
.hole{position:absolute;top:2.4mm;inset-inline-start:50%;translate:calc(-50%*var(--m)) 0;width:11mm;height:2.2mm;border-radius:9px;background:var(--paper);box-shadow:inset 0 1px 3px rgba(0,0,0,.3)}
.id-head{display:flex;align-items:center;gap:6px;margin-bottom:3mm}
.mono{flex:none;width:28px;height:28px;display:grid;place-items:center;border-radius:58% 42% 55% 45%/46% 54% 46% 54%;background:var(--accent);color:var(--navy);font:800 14px var(--f-display)}
.id-head strong{font:800 10.5px/1.3 var(--f-body);color:var(--navy);overflow:hidden;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
.id-qr{display:grid;place-items:center;margin:0 auto 3mm;width:24mm;height:24mm;padding:2mm;background:#fff;border:1.5px dashed var(--line-strong);border-radius:8px;color:var(--navy)}
.id-qr svg{width:100%;height:100%}
.id-meta{display:grid;gap:3px}
.id-meta div{display:flex;justify-content:space-between;gap:6px;font-size:9px;line-height:1.4}
.id-meta small{color:var(--muted);font-weight:600}
.id-meta b{font-weight:800;color:var(--navy);direction:ltr}

.kicker{margin:0 0 1mm;font:600 15px/1.3 var(--f-hand);color:var(--red)}
.cover h1{margin:0;font:700 27px/1.55 var(--f-display);letter-spacing:0;color:var(--navy);overflow-wrap:anywhere}
.cover mark{color:inherit;padding:0 .18em;background:linear-gradient(transparent 56%,var(--hl) 56% 92%,transparent 92%);border-radius:2px;-webkit-box-decoration-break:clone;box-decoration-break:clone}
.squiggle{display:block;width:34mm;height:10px;margin:3px 0 7px;background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 132 10'%3E%3Cpath d='M2 6C22 1 40 9 66 5s46-3 64 1' fill='none' stroke='%23ffc43c' stroke-width='4' stroke-linecap='round'/%3E%3C/svg%3E") no-repeat center/contain}
.sub{margin:0;font:600 17px/1.5 var(--f-hand);color:var(--ink2);overflow-wrap:anywhere}

.side{display:grid;justify-items:center;gap:7mm}
.sticky{position:relative;padding:3mm 4.5mm;background:var(--hl);color:#2a2a3a;font:600 17px/1.3 var(--f-hand);text-align:center;border-radius:2px;rotate:calc(3deg*var(--m));box-shadow:0 10px 16px rgba(60,40,10,.16),0 2px 3px rgba(60,40,10,.12)}
.sticky::before{content:"";position:absolute;top:-9px;inset-inline-start:50%;translate:calc(-50%*var(--m)) 0;width:16mm;height:5mm;background:rgba(255,255,255,.65);border:1px solid rgba(0,0,0,.06);rotate:-3deg}
.sticky small{display:block;font:700 9px/1.3 var(--f-body);letter-spacing:.04em;opacity:.6;margin-bottom:1px}
.stamp{flex:none;width:26mm;height:26mm;display:grid;place-items:center;align-content:center;text-align:center;color:rgba(217,70,50,.88);border:4px double currentColor;border-radius:50%;rotate:calc(-12deg*var(--m));font-family:var(--f-display)}
.stamp b{display:block;font-size:15px;line-height:1.2;font-weight:800;letter-spacing:.03em}
.stamp span{display:block;margin-top:2px;padding-top:2px;border-top:1.5px solid currentColor;font-size:10px;font-weight:700;line-height:1.2}

.tags{display:flex;flex-wrap:wrap;gap:7px;margin:-2mm 0 8mm}
.tag{position:relative;display:inline-flex;align-items:center;gap:6px;max-width:100%;padding:4px 12px;padding-inline-start:22px;background:#fff;border:1.5px dashed var(--line-strong);border-radius:8px;font-size:10.5px;overflow-wrap:anywhere}
.tag::before{content:"";position:absolute;inset-inline-start:8px;top:50%;translate:0 -50%;width:7px;height:7px;border-radius:50%;background:var(--paper);box-shadow:inset 0 1px 2px rgba(0,0,0,.35)}
.tag span{color:var(--muted);font-weight:600}.tag b{color:var(--navy);font-weight:800}

/* ---------- الأقسام: كروت بيضا على الورقة ---------- */
section.card{position:relative;margin:0 0 8mm;padding:5.5mm 6mm 6mm;background:var(--card);border:1px solid var(--line);border-radius:14px;box-shadow:0 1px 2px rgba(60,40,10,.05),0 8px 20px rgba(60,40,10,.05);counter-increment:sec}
section.card::before{content:"";position:absolute;top:-9px;inset-inline-end:14mm;width:18mm;height:5.5mm;background:rgba(255,228,126,.85);border:1px solid rgba(0,0,0,.06);rotate:calc(-2.5deg*var(--m));box-shadow:0 1px 2px rgba(60,40,10,.1)}
section.card:nth-of-type(even)::before{inset-inline-end:auto;inset-inline-start:14mm;rotate:calc(2deg*var(--m));background:rgba(255,255,255,.7)}
h2{display:flex;align-items:center;gap:10px;margin:0 0 4.5mm;break-after:avoid}
.num{flex:none;width:28px;height:28px;display:grid;place-items:center;border-radius:58% 42% 55% 45%/46% 54% 46% 54%;background:var(--accent);color:var(--navy);font:800 13px var(--f-display);box-shadow:2px 2px 0 var(--navy)}
.num::before{content:counter(sec)}
html[lang=ar] .num::before{content:counter(sec,arabic-indic)}
.ttl{min-width:0;font:700 16.5px/1.4 var(--f-display);letter-spacing:0;color:var(--navy)}
.ttl::after{content:"";display:block;width:64px;height:7px;margin-top:2px;background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 132 10'%3E%3Cpath d='M2 6C22 1 40 9 66 5s46-3 64 1' fill='none' stroke='%23ffc43c' stroke-width='4' stroke-linecap='round'/%3E%3C/svg%3E") no-repeat center/contain}
.note{position:relative;margin:0 0 4.5mm;padding:2.5mm 4mm;background:#fff3cf;border-inline-start:4px solid var(--accent);border-radius:4px 10px 10px 4px;font:600 15px/1.5 var(--f-hand);color:#44526d;rotate:calc(-.5deg*var(--m))}

/* ---------- السبورة (KPIs) ---------- */
.board{position:relative;margin:0 0 5mm;padding:5mm 5mm 7mm;border-radius:10px;border:4px solid #9a6a3c;color:#f4f1e6;
  background:radial-gradient(520px 180px at 18% 0%,rgba(255,255,255,.08),transparent 60%),radial-gradient(360px 160px at 95% 100%,rgba(255,255,255,.05),transparent 60%),#0d2447;
  box-shadow:inset 0 0 18px rgba(0,0,0,.5),0 2px 5px rgba(60,40,10,.2);break-inside:avoid}
.board-grid{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:4.5mm 3mm}
.k{text-align:center;min-width:0}
.k b{display:block;font:700 25px/1.2 var(--f-display);color:#f4f1e6;overflow-wrap:anywhere}
.k svg{display:block;width:68%;height:7px;margin:3px auto 4px;color:#ffe47e}
.k span{display:block;font-size:10px;line-height:1.4;font-weight:600;color:#c4cfe4}
.k.good b,.k.good svg{color:#86efac}.k.warn b,.k.warn svg{color:#fcd34d}.k.bad b,.k.bad svg{color:#fda4af}
.ledge{position:absolute;inset-inline:-4px;bottom:-4px;height:9px;background:#9a6a3c;border-radius:0 0 6px 6px}
.ledge i{position:absolute;display:block}
.ledge .chalk{top:-4px;inset-inline-start:14%;width:20px;height:5px;border-radius:2px;background:#f4f1e6;rotate:-3deg}
.ledge .eraser{top:-7px;inset-inline-end:12%;width:30px;height:9px;border-radius:2px;background:linear-gradient(#ffc43c 0 55%,#07173d 55%)}

/* ---------- الأشرطة: زي كشف الدرجات ---------- */
.tr{display:grid;grid-template-columns:minmax(0,1fr);gap:8px;margin:0 0 4.5mm;padding:4mm 4.5mm;background:var(--paper-soft);border:1.5px dashed var(--line-strong);border-radius:12px;break-inside:avoid}
.tr-row{display:grid;grid-template-columns:minmax(80px,27%) minmax(0,1fr) auto;align-items:center;gap:10px;font-size:11.5px}
.tr-row>span{font-weight:700;color:var(--ink2);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.tr-row i{display:block;height:11px;border:1.5px solid var(--navy);border-radius:999px;background:#fff;overflow:hidden}
.tr-row u{display:block;height:100%;border-radius:999px;background:var(--accent);border-inline-end:1.5px solid var(--navy);text-decoration:none}
.tr-row.good u{background:#34d399}.tr-row.warn u{background:#fb923c}.tr-row.bad u{background:#fb7185}
.tr-row b{min-width:44px;text-align:end;font-weight:800;color:var(--navy)}

/* ---------- الجداول ---------- */
.tbl{border:1.5px solid var(--line);border-radius:12px;overflow:hidden;background:#fff}
.tbl table{width:100%;border-collapse:collapse;font-size:11.5px}
.tbl thead{display:table-header-group}
.tbl tr{break-inside:avoid}
.tbl th{padding:8px 10px;text-align:start;background:var(--paper-soft);color:var(--muted);font-weight:800;font-size:10.5px;white-space:nowrap;border-bottom:2px dashed var(--line-strong)}
.tbl td{padding:7px 10px;border-bottom:1px solid #f1eddf;vertical-align:middle;color:var(--ink2);font-weight:500;overflow-wrap:break-word}
.tbl td:first-child{font-weight:800;color:var(--navy)}
.tbl tbody tr:nth-child(even) td{background:#fffdf6}
.tbl tbody tr:last-child td{border-bottom:0}
.tbl .empty td{text-align:center;color:var(--muted);padding:16px;font-weight:700}
.badge{display:inline-block;padding:0 10px;border:1.5px solid;border-radius:999px;font-weight:800;font-size:10.5px;line-height:1.7;white-space:nowrap}
.badge.good{background:#d6f5ea;color:#0f6b4a;border-color:#9be3c6}
.badge.warn{background:#fff3cf;color:#8a5a00;border-color:#f0d27a}
.badge.bad{background:#ffe1ea;color:#a3152f;border-color:#f5a8bb}
.badge.info{background:#dbe8ff;color:#1b4fc9;border-color:#a9c5ff}

/* ---------- التوقيعات + الفوتر (تذكرة) ---------- */
.sign{display:grid;grid-template-columns:1fr 1fr;gap:6mm;margin:2mm 0 7mm;break-inside:avoid}
.sign div{position:relative;min-height:24mm;padding:3mm 4mm;background:#fff;border:1.5px dashed var(--line-strong);border-radius:12px}
.sign div span{position:absolute;inset-inline:4mm;bottom:3mm;padding-top:2px;border-top:1.5px solid var(--navy);font:600 14px/1.4 var(--f-hand);color:var(--muted)}
.ticket{position:relative;display:grid;grid-template-columns:minmax(0,1fr) 34mm;margin-bottom:2mm;background:var(--accent-soft);border:1.5px solid var(--navy);border-radius:12px;box-shadow:3px 3px 0 var(--navy);break-inside:avoid}
.tk-main{min-width:0;padding:3.5mm 5mm;display:grid;gap:1px;align-content:center;overflow-wrap:anywhere}
.tk-main small{font-size:9.5px;font-weight:700;color:var(--muted);letter-spacing:.03em}
.tk-main b{font:700 14px/1.4 var(--f-display);color:var(--navy)}
.tk-main span{font-size:10.5px;color:var(--ink2);font-weight:600}
.tk-stub{position:relative;display:grid;justify-items:center;align-content:center;gap:2px;padding:3mm;border-inline-start:2px dashed var(--navy);color:var(--navy)}
.tk-stub svg{width:13mm;height:13mm}
.tk-stub small{font:800 9px ui-monospace,SFMono-Regular,Menlo,monospace;direction:ltr;letter-spacing:.04em}
.tk-stub::before,.tk-stub::after{content:"";position:absolute;inset-inline-start:-8px;width:14px;height:14px;border-radius:50%;background:#fffdf6;border:1.5px solid var(--navy)}
.tk-stub::before{top:-8px}.tk-stub::after{bottom:-8px}

/* ---------- تابلت ---------- */
@media screen and (max-width:860px){
  .page{margin:0 auto;border-radius:0;box-shadow:none}
  .in{padding-inline-start:18mm;padding-inline-end:5mm}
  .cover{grid-template-columns:minmax(150px,30%) minmax(0,1fr);margin-top:15mm}
  .side{grid-column:1/-1;display:flex;flex-wrap:wrap;justify-content:space-around;align-items:center;gap:20px}
  .tbl{overflow-x:auto}
  .tbl th{white-space:normal;padding:8px 6px}
  .tbl td{padding:7px 6px}
}

/* ---------- موبايل ---------- */
@media screen and (max-width:620px){
  body{font-size:13px;background:#fffdf6}
  .toolbar{flex-direction:column;align-items:stretch;gap:8px;text-align:center;font-size:12px;
    padding:calc(10px + env(safe-area-inset-top,0px)) 12px 10px}
  .toolbar button{min-height:44px;font-size:14px}
  .page,html[dir=rtl] .page{background-image:repeating-linear-gradient(to bottom,transparent 0 31px,rgba(70,110,190,.13) 31px 32px);background-repeat:repeat;background-size:auto;background-position:0 0}
  .sp{height:8px}
  .in{padding-inline:12px;padding-bottom:env(safe-area-inset-bottom,0px)}

  .cover{display:flex;flex-direction:column;align-items:stretch;gap:18px;margin:14px 0 24px}
  .head{order:-1;text-align:center}
  .cover h1{font-size:23px}
  .squiggle{margin-inline:auto}
  .id{rotate:none;display:grid;grid-template-columns:84px minmax(0,1fr);gap:8px 14px;align-items:center;padding:12px}
  .lanyard,.hole{display:none}
  .id-head{grid-column:1/-1;margin:0}
  .id-head strong{font-size:13px}
  .id-qr{width:84px;height:84px;margin:0;padding:7px}
  .id-meta{gap:8px}
  .id-meta div{font-size:12px}
  .side{gap:16px}
  .stamp{width:92px;height:92px}

  .tags{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));margin:0 0 24px}
  .tag{display:grid;gap:0;font-size:12px}

  section.card{margin-bottom:22px;padding:18px 12px 14px}
  section.card::before{inset-inline-end:24px;width:64px;height:18px}
  section.card:nth-of-type(even)::before{inset-inline-end:auto;inset-inline-start:24px}
  h2{margin-bottom:14px}
  .note{rotate:none;padding:10px 12px}

  .board{padding:16px 10px 22px;margin-bottom:16px}
  .board-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:18px 10px}
  .k b{font-size:22px}
  .k span{font-size:11.5px}

  .tr{gap:14px;padding:12px}
  .tr-row{grid-template-columns:minmax(0,1fr) auto;gap:4px 10px;font-size:12.5px}
  .tr-row>span{grid-column:1/-1;white-space:normal;overflow-wrap:anywhere}

  /* كل صف في الجدول بيتحول لكارت */
  .tbl{border:0;background:transparent;border-radius:0;overflow:visible}
  .tbl table,.tbl tbody{display:block;width:100%}
  .tbl thead{display:none}
  .tbl tbody tr{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px 12px;margin-bottom:10px;padding:12px;background:#fff;border:1.5px solid var(--line);border-radius:12px}
  .tbl tbody tr td{display:block;min-width:0;padding:0;border:0;background:transparent;font-size:13px;overflow-wrap:anywhere}
  .tbl tbody tr td::before{content:attr(data-label);display:block;font-size:10.5px;font-weight:700;color:var(--muted)}
  .tbl tbody tr.empty td{grid-column:1/-1;padding:4px}
  .tbl .empty td::before{display:none}
  .badge{white-space:normal}

  .sign{gap:10px;margin-bottom:20px}
  .sign div{min-height:96px}
  .sign div span{inset-inline:10px;bottom:10px;font-size:13px}
  .ticket{grid-template-columns:minmax(0,1fr) 92px;margin-bottom:12px}
  .tk-main{padding:12px}
}
@media screen and (max-width:360px){
  .sign{grid-template-columns:minmax(0,1fr)}
  .tbl tbody tr{grid-template-columns:minmax(0,1fr)}
}

/* ---------- الطباعة: A4 ثابت مهما كان الجهاز ---------- */
@page{size:A4;margin:0}
@media print{
  body{background:#fff}
  .toolbar{display:none}
  .page{margin:0;max-width:none;box-shadow:none;border-radius:0}
}
`;

export function renderReport(win: Window, o: ReportOptions) {
  const ar = o.lang === "ar";
  const locale = ar ? "ar-EG" : "en-US";
  const nowDate = new Date();
  const now = new Intl.DateTimeFormat(locale, { dateStyle: "long", timeStyle: "short" }).format(nowDate);
  const day = new Intl.DateTimeFormat(locale, { dateStyle: "long" }).format(nowDate);
  const shortDay = new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "2-digit", year: "2-digit" }).format(nowDate);
  const school = o.schoolName ?? "";
  const initial = (school || o.title).trim().charAt(0) || "S";
  const seed = `${school}|${o.title}|${nowDate.toISOString().slice(0, 10)}`;
  const reportId = `RPT-${hash(seed).toString(36).toUpperCase().slice(0, 6)}`;
  const stampText = o.stamp ?? (ar ? "رسمي" : "OFFICIAL");

  const sections = o.sections
    .map((s) => {
      const note = s.note ? `<p class="note">${escapeHtml(s.note)}</p>` : "";

      const kpis = s.kpis?.length
        ? `<div class="board"><div class="board-grid">${s.kpis
            .map(
              (k) =>
                `<div class="k ${k.tone ?? ""}"><b>${escapeHtml(k.value)}</b>${SQUIGGLE_SVG}<span>${escapeHtml(k.label)}</span></div>`
            )
            .join("")}</div><div class="ledge" aria-hidden="true"><i class="chalk"></i><i class="eraser"></i></div></div>`
        : "";

      let bars = "";
      if (s.bars?.length) {
        const auto = Math.max(1, ...s.bars.map((b) => b.value));
        bars = `<div class="tr">${s.bars
          .map((b) => {
            const max = b.max ?? auto;
            const w = Math.max(0, Math.min(100, (b.value / (max || 1)) * 100));
            return `<div class="tr-row ${b.tone ?? ""}"><span>${escapeHtml(b.label)}</span><i><u style="width:${w}%"></u></i><b>${escapeHtml(b.display ?? b.value)}</b></div>`;
          })
          .join("")}</div>`;
      }

      let table = "";
      if (s.table) {
        const { headers, rows } = s.table;
        const head = headers.map((h) => `<th>${escapeHtml(h)}</th>`).join("");
        // data-label: عنوان العمود بيظهر فوق القيمة في كروت الموبايل
        const body = rows.length
          ? rows
              .map(
                (r) =>
                  `<tr>${r.map((c, i) => `<td data-label="${escapeHtml(headers[i] ?? "")}">${cellHtml(c)}</td>`).join("")}</tr>`
              )
              .join("")
          : `<tr class="empty"><td colspan="${headers.length}">${ar ? "لا توجد بيانات" : "No data"}</td></tr>`;
        table = `<div class="tbl"><table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table></div>`;
      }

      const head = s.title
        ? `<h2><span class="num" aria-hidden="true"></span><span class="ttl">${escapeHtml(s.title)}</span></h2>`
        : "";

      return `<section class="card">${head}${note}${kpis}${bars}${table}</section>`;
    })
    .join("");

  const tags = o.meta?.length
    ? `<div class="tags">${o.meta
        .map((m) => `<div class="tag"><span>${escapeHtml(m.label)}</span><b>${escapeHtml(m.value)}</b></div>`)
        .join("")}</div>`
    : "";

  const signatures =
    o.signatures === false
      ? ""
      : `<div class="sign"><div><span>${ar ? "توقيع مدير المدرسة" : "Principal signature"}</span></div><div><span>${ar ? "ختم المدرسة" : "School stamp"}</span></div></div>`;

  const html = `<!doctype html><html lang="${o.lang}" dir="${ar ? "rtl" : "ltr"}"><head><meta charset="utf-8">
${VIEWPORT}
<title>Report-${reportId}-${nowDate.toISOString().slice(0, 10)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="${FONTS_URL}" rel="stylesheet">
<style>${CSS}</style></head><body>
<div class="toolbar"><span>${ar ? "اختار «Save as PDF» من نافذة الطباعة لتحميل الملف" : "Choose “Save as PDF” in the print dialog to download"}</span>
<button onclick="window.print()">${ar ? "تحميل PDF / طباعة" : "Download PDF / Print"}</button></div>
<div class="page">
<table class="sheet">
<thead><tr><td><div class="sp"></div></td></tr></thead>
<tfoot><tr><td><div class="sp"></div></td></tr></tfoot>
<tbody><tr><td><div class="in">

  <header class="cover">
    <div class="id">
      <span class="lanyard"></span><span class="hole"></span>
      <div class="id-head"><span class="mono">${escapeHtml(initial)}</span><strong>${escapeHtml(school)}</strong></div>
      <div class="id-qr">${qrSvg(seed)}</div>
      <div class="id-meta">
        <div><small>${ar ? "رقم التقرير" : "Report ID"}</small><b>${escapeHtml(reportId)}</b></div>
        <div><small>${ar ? "التاريخ" : "Date"}</small><b>${escapeHtml(shortDay)}</b></div>
      </div>
    </div>

    <div class="head">
      <p class="kicker">${ar ? "تقرير رسمي" : "Official report"}${school ? ` · ${escapeHtml(school)}` : ""}</p>
      <h1><mark>${escapeHtml(o.title)}</mark></h1>
      <i class="squiggle"></i>
      ${o.subtitle ? `<p class="sub">${escapeHtml(o.subtitle)}</p>` : ""}
    </div>

    <div class="side">
      <div class="sticky"><small>${ar ? "صدر في" : "ISSUED"}</small>${escapeHtml(day)}</div>
      <div class="stamp"><div><b>${escapeHtml(stampText)}</b><span>${nowDate.getFullYear()}</span></div></div>
    </div>
  </header>

  ${tags}
  ${sections}
  ${signatures}

  <div class="ticket">
    <div class="tk-main">
      <small>${ar ? "تم إنشاء التقرير" : "Report generated"}</small>
      <b>${escapeHtml(school || o.title)}</b>
      <span>${escapeHtml(now)}</span>
    </div>
    <div class="tk-stub">${qrSvg(seed + "|stub", 11, 48)}<small>${escapeHtml(reportId)}</small></div>
  </div>

</div></td></tr></tbody>
</table>
</div>
<script>
(function(){
  // على الموبايل والتابلت بنعرض التقرير الأول، والطباعة بزرار التحميل
  if(window.matchMedia("(max-width:860px), (pointer:coarse)").matches) return;
  var done=false;
  function go(){ if(done) return; done=true; setTimeout(function(){ window.print(); },350); }
  window.addEventListener("load",function(){
    if(document.fonts && document.fonts.load){
      var faces=${ar}?['700 24px "El Messiri"','500 14px "IBM Plex Sans Arabic"','700 14px "IBM Plex Sans Arabic"','600 16px "Aref Ruqaa"']:['700 24px "Fraunces"','500 14px "Plus Jakarta Sans"','800 14px "Plus Jakarta Sans"','600 16px "Caveat"'];
      Promise.all(faces.map(function(f){return document.fonts.load(f).catch(function(){});})).then(function(){ return document.fonts.ready; }).then(go);
      setTimeout(go,3000);
    } else setTimeout(go,900);
  });
})();
</script>
</body></html>`;

  win.document.open();
  win.document.write(html);
  win.document.close();
}