import * as db from "./db.js";
export const esc = s => String(s ?? "").replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const money = (r, n) => `${esc(r.currency)} ${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

export const page = (title, body) => `<!doctype html><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(title)} | PriceLock</title>
<style>
body{font:16px/1.5 "Segoe UI",system-ui,sans-serif;background:#eef1f4;color:#14233b;max-width:760px;margin:auto;padding:20px}
a{color:#14233b}h1{margin:.4em 0}main{background:#fff;border-top:6px solid #14233b;padding:20px}
table{width:100%;border-collapse:collapse;margin:16px 0}td,th{text-align:left;padding:8px 4px;border-bottom:1px solid #d5dbe3}
.bad{background:#fde5e2;color:#8f1d12}input,textarea{font:inherit;width:100%;box-sizing:border-box;padding:8px;margin:4px 0 12px}
button{font:inherit;padding:8px 16px;background:#14233b;color:#fff;border:0;cursor:pointer}form.in{display:inline}.scroll{overflow-x:auto}
</style><p><b>PriceLock</b></p><main>${body}</main>`;

const itemTable = r => `<div class=scroll><table><tr><th>Item<th>Qty<th>Unit price</tr>${r.items.map(i =>
  `<tr><td>${esc(i.name)}<td>${i.qty}<td>${money(r, i.price)}`).join("")}</table></div><p><b>Total ${money(r, db.total(r.items))}</b></p>`;
const historyList = r => `<h3>History</h3><ul>${r.history.map(h =>
  `<li>${new Date(h.at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}: ${esc(h.what)}`).join("")}</ul>`;

export const home = rows => page("Requests", `<h1>Purchase requests</h1>${rows.length ? `<table>${rows.map(r =>
  `<tr><td><a href="/r/${r.id}">${esc(r.title)}</a><br>${esc(r.vendor)}<td>${money(r, db.total(r.items))}<td>${r.status}${
  db.compare(r).some(l => l.problem && !l.decision) ? ' <span class=bad>Overbilling to check</span>' : ""}`).join("")}</table>`
  : "<p>No requests yet. Give Claude a vendor quote and ask it to create a purchase request.</p>"}`);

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

export const detail = (r, base) => page(r.title, `<a href="/">All requests</a><h1>${esc(r.title)}</h1><p>${esc(r.vendor)}, ${r.status}</p>
${itemTable(r)}
${r.status === "draft" ? `<form method=post action="/r/${r.id}/send"><button>Send for approval</button></form>` : ""}
${r.status === "pending" ? `<p>Share this approval link:<input readonly value="${esc(base)}/a/${r.token}"></p>` : ""}
${invoiceBlock(r)}
<details><summary>Edit request (needs approval again)</summary><form method=post action="/r/${r.id}/edit">
<input type=hidden name=version value=${r.version}>Vendor<input name=vendor required value="${esc(r.vendor)}">
Title<input name=title required value="${esc(r.title)}">One item per line: name | qty | unit price
<textarea name=items rows=6 required>${esc(r.items.map(i => `${i.name} | ${i.qty} | ${i.price}`).join("\n"))}</textarea>
<button>Save changes</button></form></details>${historyList(r)}`);

export const approval = r => page("Approval", `<h1>${esc(r.title)}</h1><p>${esc(r.vendor)}, ${r.status}</p>${itemTable(r)}
${r.status === "pending" ? `<form method=post>Your name<input name=who required>
<button name=decision value=approve>Approve</button> <button name=decision value=reject>Reject</button></form>` : ""}${historyList(r)}`);
