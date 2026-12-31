import * as db from "./db.js";
export const esc = s => String(s ?? "").replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const money = (r, n) => `${esc(r.currency)} ${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

export const page = (title, body, nav = true) => `<!doctype html><html lang="en"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)} | PriceLock</title>
<link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:wght@700;800&family=DM+Sans:wght@400;600&display=swap" rel="stylesheet">
<style>
:root{--ink:#172045;--teal:#0f766e;--coral:#d9482f;--amber:#ffb547;--mint:#d5f5ee}
*{box-sizing:border-box}html{scroll-behavior:smooth}
body{margin:0;font:16px/1.6 "DM Sans",system-ui,sans-serif;color:var(--ink);background:linear-gradient(135deg,#fff1e2,#eef4ff 45%,#dff6f1);background-attachment:fixed;min-height:100vh}
h1,h2,h3,.logo{font-family:"Bricolage Grotesque",system-ui,sans-serif;line-height:1.15}
nav{position:sticky;top:0;z-index:2;display:flex;flex-wrap:wrap;gap:8px 24px;align-items:center;padding:12px max(16px,calc(50% - 480px));background:#172045f2;color:#fff}
nav a{color:#fff;text-decoration:none;border-bottom:2px solid transparent;transition:border-color .2s}nav a:hover{border-color:var(--amber)}
.logo{font-size:22px;margin-right:auto}.logo i{display:inline-block;width:12px;height:12px;border-radius:50%;background:linear-gradient(135deg,var(--amber),var(--coral));margin-right:8px}
.wrap{max-width:992px;margin:auto;padding:24px 16px}
main,.card{background:#fff;border-radius:20px;padding:28px;box-shadow:0 18px 40px #17204514;animation:rise .6s both}
.hero{display:grid;grid-template-columns:repeat(auto-fit,minmax(280px,1fr));gap:32px;align-items:center;padding:32px 0 48px}
.hero h1{font-size:clamp(36px,6vw,58px);margin:0 0 12px}
.ticket{background:var(--ink);color:#fff;border-radius:24px;padding:28px;transform:rotate(2deg);animation:float 5s ease-in-out infinite}
.ticket div{display:flex;justify-content:space-between;padding:10px 0;border-bottom:1px dashed #ffffff44}
.ticket strong{display:block;margin-top:16px;background:var(--amber);color:var(--ink);border-radius:10px;padding:8px 12px;animation:stamp .5s 1s both}
.steps{display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:16px;margin-bottom:40px;padding:0;list-style:none;counter-reset:s}
.steps li{counter-increment:s;background:#ffffffb8;border-radius:16px;padding:20px;transition:transform .25s}.steps li:hover{transform:translateY(-6px)}
.steps li::before{content:counter(s);display:grid;place-items:center;width:34px;height:34px;border-radius:50%;background:var(--teal);color:#fff;font-weight:600;margin-bottom:8px}
section,main{scroll-margin-top:90px}
a{color:var(--teal)}.scroll{overflow-x:auto}
table{width:100%;border-collapse:collapse;margin:16px 0}td,th{text-align:left;padding:14px 10px;border-bottom:1px solid #e5e9f2}
th{font-size:14px;color:#58627f}tr{transition:background .2s}tr:hover{background:var(--mint)}
.pill{display:inline-block;padding:3px 12px;border-radius:20px;background:#e9edf7;font-size:14px;text-transform:capitalize}
.approved{background:var(--mint);color:#0b5c55}.pending{background:#fff0cc;color:#7a4b00}.rejected{background:#fde3dd;color:#9f2d1a}
.bad,tr.bad{background:#fdebe6;color:#9f2d1a}span.bad{border-radius:20px;padding:3px 10px;font-size:14px}
p.bad{padding:18px;border-radius:14px;font-size:22px;animation:pulse 1.2s 2}
input,textarea{font:inherit;width:100%;padding:11px 14px;margin:4px 0 14px;border:2px solid #dfe4f0;border-radius:10px}
input:focus,textarea:focus{border-color:var(--teal);outline:0}
button,.cta{display:inline-block;font:600 16px "DM Sans",system-ui,sans-serif;padding:11px 22px;margin:4px 4px 4px 0;border:0;border-radius:30px;background:var(--coral);color:#fff;text-decoration:none;cursor:pointer;transition:transform .2s,box-shadow .2s}
button:hover,.cta:hover{transform:translateY(-2px);box-shadow:0 8px 20px #d9482f55}
button[value=approve],button[value=Accepted]{background:var(--teal)}
a:focus-visible,button:focus-visible,summary:focus-visible{outline:3px solid var(--amber);outline-offset:2px}
form.in{display:inline}summary{cursor:pointer;font-weight:600;margin:16px 0}
footer{text-align:center;color:#58627f;padding:24px}
@keyframes rise{from{opacity:0;transform:translateY(24px)}}
@keyframes float{50%{transform:rotate(-1deg) translateY(-12px)}}
@keyframes stamp{from{opacity:0;transform:scale(1.8) rotate(-8deg)}}
@keyframes pulse{50%{box-shadow:0 0 0 8px #d9482f33}}
@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important;scroll-behavior:auto!important}}
</style>
<nav><span class=logo><i></i>PriceLock</span>${nav ? `<a href="/">Home</a><a href="/#how">How it works</a><a href="/#requests">Requests</a>` : ""}</nav>
<div class=wrap>${body}</div><footer>Approve the price. Check the invoice.</footer>`;

const card = body => `<main>${body}</main>`;
const pill = s => `<span class="pill ${s}">${s}</span>`;

const itemTable = r => `<div class=scroll><table><tr><th>Item<th>Qty<th>Unit price</tr>${r.items.map(i =>
  `<tr><td>${esc(i.name)}<td>${i.qty}<td>${money(r, i.price)}`).join("")}</table></div><p><b>Total ${money(r, db.total(r.items))}</b></p>`;
const historyList = r => `<h3>History</h3><ul>${r.history.map(h =>
  `<li>${new Date(h.at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}: ${esc(h.what)}`).join("")}</ul>`;

export const home = rows => page("Home", `<div class=hero><div><h1>Catch the bill that grew.</h1>
<p>Lock the price your team approved, then check every invoice against it.</p><a class=cta href="#requests">View requests</a></div>
<div class=ticket aria-label="Example invoice check"><h3>Example check</h3><div><span>Approved</span><span>INR 50,000</span></div>
<div><span>Billed</span><span>INR 58,000</span></div><strong>INR 8,000 above approval</strong></div></div>
<section id=how><h2>How it works</h2><ol class=steps><li>Give Claude a vendor quote. It creates the request here.
<li>Check it, then send the approval link. The approved price is saved.
<li>Give Claude the invoice. Differences show up in red.</ol></section>
<main id=requests><h2>Purchase requests</h2>${rows.length ? `<div class=scroll><table><tr><th>Request<th>Approved or quoted<th>Status</tr>${rows.map(r =>
  `<tr><td><a href="/r/${r.id}">${esc(r.title)}</a><br>${esc(r.vendor)}<td>${money(r, db.total(r.items))}<td>${pill(r.status)}${
  db.compare(r).some(l => l.problem && !l.decision) ? ' <span class=bad>Check invoice</span>' : ""}`).join("")}</table></div>`
  : "<p>No requests yet. Give Claude a vendor quote and ask it to create a purchase request.</p>"}</main>`);

function invoiceBlock(r) {
  const lines = db.compare(r);
  if (!lines.length) return r.status === "approved" ? "<p>Prices are locked. When the invoice arrives, give it to Claude.</p>" : "";
  const over = lines.reduce((s, l) => s + (l.problem ? Math.max(0, l.over) : 0), 0);
  return `<h2>Invoice check</h2><p class="${over ? "bad" : ""}">Billed above approval: <b>${money(r, over)}</b></p>
  <div class=scroll><table><tr><th>Item<th>Approved<th>Billed<th>Result</tr>${lines.map(l => `<tr class="${l.problem ? "bad" : ""}">
  <td>${esc(l.name)}<td>${l.approved ? `${l.approved.qty} for ${money(r, l.approved.amount)}` : "Nothing"}<td>${l.qty} for ${money(r, l.amount)}
  <td>${l.problem || "Within approval"}${l.decision ? `<br><b>${esc(l.decision)}</b>` : l.problem ? `<br>
  <form class=in method=post action="/r/${r.id}/resolve"><input type=hidden name=key value="${esc(l.key)}">
  <button name=decision value=Accepted>Accept</button> <button name=decision value=Disputed>Dispute</button></form>` : ""}`).join("")}</table></div>`;
}

export const detail = (r, base) => page(r.title, card(`<a href="/#requests">Back to requests</a><h1>${esc(r.title)}</h1><p>${esc(r.vendor)} ${pill(r.status)}</p>
${itemTable(r)}
${r.status === "draft" ? `<form method=post action="/r/${r.id}/send"><button>Send for approval</button></form>` : ""}
${r.status === "pending" ? `<p>Share this approval link:<input readonly value="${esc(base)}/a/${r.token}"></p>` : ""}
${invoiceBlock(r)}
<details><summary>Edit request (needs approval again)</summary><form method=post action="/r/${r.id}/edit">
<input type=hidden name=version value=${r.version}>Vendor<input name=vendor required value="${esc(r.vendor)}">
Title<input name=title required value="${esc(r.title)}">One item per line: name | qty | unit price
<textarea name=items rows=6 required>${esc(r.items.map(i => `${i.name} | ${i.qty} | ${i.price}`).join("\n"))}</textarea>
<button>Save changes</button></form></details>${historyList(r)}`));

export const approval = r => page("Approval", card(`<h1>${esc(r.title)}</h1><p>${esc(r.vendor)} ${pill(r.status)}</p>${itemTable(r)}
${r.status === "pending" ? `<form method=post>Your name<input name=who required>
<button name=decision value=approve>Approve</button> <button name=decision value=reject>Reject</button></form>` : ""}${historyList(r)}`), false);
