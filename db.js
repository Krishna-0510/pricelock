import pg from "pg";
import { randomUUID } from "crypto";
const pool = new pg.Pool({ connectionString: process.env.DATABASE_URL });
export const init = () => pool.query(
  "create table if not exists requests(id text primary key, data jsonb not null, version int not null default 1, created timestamptz default now())");

const clean = items => items.map(i => ({ name: i.name.trim(), qty: Number(i.qty), price: Number(i.price) }));
export const total = items => Math.round(items.reduce((s, i) => s + i.qty * i.price, 0) * 100) / 100;
const log = (r, what) => r.history.push({ at: new Date().toISOString(), what });

export async function get(id) {
  const { rows } = await pool.query("select data, version from requests where id=$1", [id]);
  return rows[0] && { ...rows[0].data, version: rows[0].version };
}
export async function byToken(token) {
  const { rows } = await pool.query("select data, version from requests where data->>'token'=$1", [token]);
  return rows[0] && { ...rows[0].data, version: rows[0].version };
}
export async function list() {
  const { rows } = await pool.query("select data from requests where data->>'demo' is null order by created desc");
  return rows.map(r => r.data);
}
async function save({ version, ...r }) {
  const res = await pool.query("update requests set data=$1, version=version+1 where id=$2 and version=$3", [r, r.id, version]);
  if (!res.rowCount) throw new Error("This request changed while you were editing. Reload and try again.");
  return r;
}
function need(r) { if (!r) throw new Error("Request not found."); return r; }

export async function create({ vendor, title, currency, items }, demo = false) {
  // Public demo rows expire after a day and are capped at 200
  if (demo) await pool.query(`delete from requests where data->>'demo'='true' and (created < now() - interval '1 day'
    or id in (select id from requests where data->>'demo'='true' order by created desc offset 199))`);
  const r = { id: randomUUID().slice(0, 8), token: randomUUID(), vendor, title, currency: currency.toUpperCase(),
    items: clean(items), status: "draft", invoice: null, history: [] };
  if (demo) r.demo = true;
  log(r, "Created");
  await pool.query("insert into requests(id, data) values($1,$2)", [r.id, r]);
  return r;
}
export async function update(id, changes, version) {
  const r = need(await get(id));
  if (version) r.version = version;
  for (const k of ["vendor", "title", "currency"]) if (changes[k]) r[k] = changes[k];
  if (changes.items) r.items = clean(changes.items);
  // Any edit voids earlier approval and its link
  r.status = "draft"; r.invoice = null; r.token = randomUUID();
  log(r, `Edited, total now ${r.currency} ${total(r.items)}. Needs approval again`);
  return save(r);
}
export async function send(id) {
  const r = need(await get(id));
  if (r.status !== "draft") throw new Error("Only drafts can be sent.");
  r.status = "pending"; log(r, "Sent for approval");
  return save(r);
}
export async function decide(token, approve, who) {
  const r = need(await byToken(token));
  if (r.status !== "pending") throw new Error("This request is not waiting for a decision.");
  r.status = approve ? "approved" : "rejected";
  log(r, `${approve ? "Approved" : "Rejected"} by ${who} at ${r.currency} ${total(r.items)}`);
  return save(r);
}
export async function invoice(id, currency, items) {
  const r = need(await get(id));
  if (r.status !== "approved") throw new Error("Add an invoice only after the request is approved.");
  if (currency.toUpperCase() !== r.currency) throw new Error(`Invoice currency must be ${r.currency}.`);
  r.invoice = { items: clean(items), decisions: {} };
  log(r, `Invoice added, total ${r.currency} ${total(r.invoice.items)}`);
  return save(r);
}
const key = n => n.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
const group = items => items.reduce((m, i) => {
  const g = m.get(key(i.name)) || { name: i.name, qty: 0, amount: 0 };
  g.qty += i.qty; g.amount += i.qty * i.price;
  return m.set(key(i.name), g);
}, new Map());
export function compare(r) {
  if (!r.invoice) return [];
  const approved = group(r.items);
  return [...group(r.invoice.items)].map(([k, g]) => {
    const a = approved.get(k);
    const over = Math.round((g.amount - (a?.amount || 0)) * 100) / 100;
    const problem = !a ? "Not in approved quote" : g.qty > a.qty ? "Higher quantity"
      : g.amount / g.qty > a.amount / a.qty + 0.005 ? "Higher price" : "";
    return { key: k, ...g, approved: a, over, problem, decision: r.invoice.decisions[k] };
  });
}
export async function resolve(id, k, decision) {
  const r = need(await get(id));
  need(r.invoice);
  r.invoice.decisions[k] = decision;
  log(r, `${decision} flagged line: ${compare(r).find(l => l.key === k)?.name}`);
  return save(r);
}
