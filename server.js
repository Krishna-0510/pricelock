import express from "express";
import * as db from "./db.js";
import * as v from "./views.js";
import { handle } from "./mcp.js";

const { DATABASE_URL, APP_USER, APP_PASSWORD, MCP_KEY, BASE_URL, PORT = 3000 } = process.env;
if (!DATABASE_URL || !APP_USER || !APP_PASSWORD || !MCP_KEY) throw new Error("Set DATABASE_URL, APP_USER, APP_PASSWORD, MCP_KEY");

const app = express();
app.set("trust proxy", 1);
app.use(express.json(), express.urlencoded({ extended: false }));
const wrap = fn => (req, res) => fn(req, res).catch(e => res.status(400).send(v.page("Problem", `<p>${v.esc(e.message)}</p>`)));
const base = req => BASE_URL || `${req.protocol}://${req.get("host")}`;

app.post(`/mcp/${MCP_KEY}`, wrap(handle));
app.all(`/mcp/${MCP_KEY}`, (req, res) => res.sendStatus(405));

// Public approval link, protected by its unguessable token
app.get("/a/:token", wrap(async (req, res) => {
  const r = await db.byToken(req.params.token);
  if (!r) throw new Error("This link is no longer valid. Ask for a new one.");
  res.send(v.approval(r));
}));
app.post("/a/:token", wrap(async (req, res) => {
  await db.decide(req.params.token, req.body.decision === "approve", String(req.body.who).slice(0, 80));
  res.redirect(303, req.originalUrl);
}));

app.use((req, res, next) => {
  const expected = "Basic " + Buffer.from(`${APP_USER}:${APP_PASSWORD}`).toString("base64");
  if (req.headers.authorization !== expected) return res.set("WWW-Authenticate", 'Basic realm="PriceLock"').sendStatus(401);
  const origin = req.get("origin");
  if (req.method === "POST" && origin && new URL(origin).host !== req.get("host")) return res.sendStatus(403);
  next();
});
app.get("/", wrap(async (req, res) => res.send(v.home(await db.list()))));
app.get("/r/:id", wrap(async (req, res) => {
  const r = await db.get(req.params.id);
  if (!r) throw new Error("Request not found.");
  res.send(v.detail(r, base(req)));
}));
const back = (req, res) => res.redirect(303, `/r/${req.params.id}`);
app.post("/r/:id/send", wrap(async (req, res) => { await db.send(req.params.id); back(req, res); }));
app.post("/r/:id/resolve", wrap(async (req, res) => {
  await db.resolve(req.params.id, req.body.key, req.body.decision === "Accepted" ? "Accepted" : "Disputed"); back(req, res);
}));
app.post("/r/:id/edit", wrap(async (req, res) => {
  const items = req.body.items.split("\n").filter(l => l.trim()).map(l => {
    const [name, qty, price] = l.split("|").map(s => s?.trim());
    if (!name || !(Number(qty) > 0) || !price || !Number.isFinite(Number(price))) throw new Error(`Check this line: ${l}`);
    return { name, qty, price };
  });
  if (!items.length) throw new Error("Add at least one item.");
  await db.update(req.params.id, { vendor: req.body.vendor, title: req.body.title, items }, Number(req.body.version));
  back(req, res);
}));

await db.init();
app.listen(PORT, () => console.log(`PriceLock on ${PORT}`));
