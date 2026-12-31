import express from "express";
import * as db from "./db.js";
import { page, esc } from "./views.js";

export function parseItems(text) {
  const lines = String(text || "").split("\n").filter(l => l.trim());
  if (!lines.length) throw new Error("Add at least one item.");
  if (lines.length > 20) throw new Error("Use 20 lines or fewer.");
  return lines.map(l => {
    const [name, qty, price] = l.split("|").map(s => s?.trim());
    if (!name || !(Number(qty) > 0) || !price || !Number.isFinite(Number(price))) throw new Error(`Check this line: ${l}`);
    return { name: name.slice(0, 80), qty, price };
  });
}
const money = n => `INR ${n.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const text = items => esc(items.map(i => `${i.name} | ${i.qty} | ${i.price}`).join("\n"));
const view = body => page("Live demo", body, false);
const pill = s => `<span class="pill ${s}">${s}</span>`;
const short = (s, d) => String(s || "").trim().slice(0, 80) || d;
const form = (url, body) => `<form method=post action="${url}">${body}</form>`;
const itemsBox = value => `One item per line: name | qty | unit price<textarea name=items rows=4 required>${value}</textarea>`;
const quoteForm = (url, vendor, title, items, label) => form(url, `Vendor<input name=vendor required value="${esc(vendor)}">
Title<input name=title required value="${esc(title)}">${itemsBox(items)}<button>${label}</button>`);

const start = () => view(`<div class=hero><div><h1>Catch the bill that grew.</h1>
<p>No login needed. Lock a quote, approve it, then check the vendor's invoice against it.</p></div>
<div class=ticket><h3>Example check</h3><div><span>Approved</span><span>INR 50,000</span></div>
<div><span>Billed</span><span>INR 58,000</span></div><strong>INR 8,000 above approval</strong></div></div>
<main><h2>1. Enter the quote</h2>
${quoteForm("/demo", "Acme Cloud", "Cloud licences", "Licence | 10 | 5000", "Create request")}</main>`);

function result(r) {
  const lines = db.compare(r);
  const over = lines.reduce((s, l) => s + (l.problem ? Math.max(0, l.over) : 0), 0);
  return `<h2>5. Invoice check</h2><p class="${over ? "bad" : ""}">Billed above approval: <b>${money(over)}</b></p>
<div class=scroll><table><tr><th>Item<th>Approved<th>Billed<th>Result</tr>${lines.map(l => `<tr class="${l.problem ? "bad" : ""}">
<td>${esc(l.name)}<td>${l.approved ? `${l.approved.qty} for ${money(l.approved.amount)}` : "Nothing"}<td>${l.qty} for ${money(l.amount)}
<td>${l.problem || "Within approval"}${l.decision ? `<br><b>${esc(l.decision)}</b>` : l.problem ? form(`/demo/${r.id}/resolve`,
  `<input type=hidden name=key value="${esc(l.key)}"><button name=decision value=Accepted>Accept</button> <button name=decision value=Disputed>Dispute</button>`) : ""}`).join("")}</table></div>`;
}

function steps(r) {
  const url = a => `/demo/${r.id}/${a}`;
  const next = {
    draft: `<h2>2. Send for approval</h2>${form(url("send"), "<button>Send for approval</button>")}`,
    pending: `<h2>3. Approve as the manager</h2>${form(url("decide"), `Your name<input name=who required value="Reviewer">
<button name=decision value=approve>Approve</button> <button name=decision value=reject>Reject</button>`)}`,
    rejected: "<p>Rejected. Edit the quote below to try again.</p>",
    approved: `<h2>4. Enter the vendor invoice</h2><p>Prices are locked. The sample below overbills on purpose.</p>
${form(url("invoice"), `${itemsBox(r.invoice ? text(r.invoice.items) : "Licence | 10 | 5500\nSetup fee | 1 | 3000")}<button>Check invoice</button>`)}`
  }[r.status];
  return view(`<main><a href="/demo">Start over</a><h1>${esc(r.title)}</h1><p>${esc(r.vendor)} ${pill(r.status)}</p>
<div class=scroll><table><tr><th>Item<th>Qty<th>Unit price</tr>${r.items.map(i => `<tr><td>${esc(i.name)}<td>${i.qty}<td>${money(i.price)}`).join("")}</table></div>
<p><b>Total ${money(db.total(r.items))}</b></p>${next}${r.invoice ? result(r) : ""}
<details><summary>Edit quote (cancels approval)</summary>${quoteForm(url("edit"), r.vendor, r.title, text(r.items), "Save changes")}</details>
<h3>History</h3><ul>${r.history.map(h => `<li>${new Date(h.at).toLocaleString("en-IN", { timeZone: "Asia/Kolkata" })}: ${esc(h.what)}`).join("")}</ul></main>`);
}

export const demo = express.Router();
const wrap = fn => (req, res) => fn(req, res).catch(e => res.status(400).send(
  view(`<main><p>${esc(e.message)}</p><a href="/demo">Start over</a></main>`)));
const quote = b => ({ vendor: short(b.vendor, "Vendor"), title: short(b.title, "Request"), items: parseItems(b.items) });
// Only demo records are reachable without login
async function load(id) {
  const r = await db.get(id);
  if (!r?.demo) throw new Error("Demo request not found. It may have expired.");
  return r;
}
demo.get("/", (req, res) => res.send(start()));
demo.post("/", wrap(async (req, res) => {
  const r = await db.create({ ...quote(req.body), currency: "INR" }, true);
  res.redirect(303, `/demo/${r.id}`);
}));
demo.get("/:id", wrap(async (req, res) => res.send(steps(await load(req.params.id)))));
const actions = {
  send: r => db.send(r.id),
  decide: (r, b) => db.decide(r.token, b.decision === "approve", short(b.who, "Reviewer")),
  invoice: (r, b) => db.invoice(r.id, "INR", parseItems(b.items)),
  resolve: (r, b) => db.resolve(r.id, b.key, b.decision === "Accepted" ? "Accepted" : "Disputed"),
  edit: (r, b) => db.update(r.id, quote(b))
};
for (const [name, act] of Object.entries(actions)) demo.post(`/:id/${name}`, wrap(async (req, res) => {
  await act(await load(req.params.id), req.body);
  res.redirect(303, `/demo/${req.params.id}`);
}));
