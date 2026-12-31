import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import { z } from "zod";
import * as db from "./db.js";

const items = z.array(z.object({ name: z.string().min(1), qty: z.number().positive(), price: z.number() }))
  .min(1).describe("Line items. price is per unit. Include tax, fees and discounts as their own lines.");

function build(base) {
  const s = new McpServer({ name: "pricelock", version: "1.0.0" });
  const view = r => ({ id: r.id, vendor: r.vendor, title: r.title, currency: r.currency, status: r.status,
    items: r.items, total: db.total(r.items), problems: db.compare(r).filter(l => l.problem), url: `${base}/r/${r.id}` });
  const tool = (name, description, inputSchema, fn) => s.registerTool(name, { description, inputSchema }, async args => {
    try { return { content: [{ type: "text", text: JSON.stringify(await fn(args)) }] }; }
    catch (e) { return { isError: true, content: [{ type: "text", text: e.message }] }; }
  });
  tool("create_request", "Create a draft purchase request from a vendor quote. A person reviews and sends it.",
    { vendor: z.string(), title: z.string(), currency: z.string().length(3), items },
    async a => view(await db.create(a)));
  tool("list_requests", "List purchase requests with status, approved items and invoice problems.", {},
    async () => (await db.list()).map(view));
  tool("update_request", "Change a request. This cancels any approval and removes the invoice. Confirm with the user first.",
    { id: z.string(), vendor: z.string().optional(), title: z.string().optional(), items: items.optional() },
    async ({ id, ...c }) => view(await db.update(id, c)));
  tool("add_invoice", "Attach a vendor invoice to an approved request and compare it. First call list_requests. Reuse the approved item name only when a line is truly the same item. Copy quantities and prices exactly as billed.",
    { id: z.string(), currency: z.string().length(3), items },
    async a => view(await db.invoice(a.id, a.currency, a.items)));
  return s;
}
export async function handle(req, res) {
  const server = build(process.env.BASE_URL || `https://${req.get("host")}`);
  const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
  res.on("close", () => { transport.close(); server.close(); });
  await server.connect(transport);
  await transport.handleRequest(req, res, req.body);
}
