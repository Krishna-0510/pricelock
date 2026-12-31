# PriceLock
Checks that vendors bill what was approved. No AI inside.

## Deploy
1. Create a free Postgres database on Neon and copy its connection string.
2. Push this folder to GitHub.
3. On Render, create a Web Service from it. Build: `npm install`. Start: `npm start`.
4. Set DATABASE_URL, APP_USER, APP_PASSWORD, MCP_KEY (long random string) and BASE_URL (your Render URL, no trailing slash).

## Connect to Claude
Settings > Connectors > Add custom connector. URL: `https://YOUR-APP.onrender.com/mcp/YOUR_MCP_KEY`

## Demo
1. "Create a purchase request: Acme Cloud, 10 licences at INR 5000 each."
2. Open the app, edit, send, and approve from the link.
3. "Add this invoice to the Acme request: 10 licences at INR 5500, setup fee INR 3000."
4. The app shows INR 8000 billed above approval.

## Limits
One shared login and a secret MCP URL: fine for a demo, not for production. Approver names are typed, not verified.
