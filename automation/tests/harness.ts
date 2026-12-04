// Infrastructure harness only: this is not Hexora or a replacement for its authentication/backend.
import { createServer } from "node:http";
import { randomUUID } from "node:crypto";
import { loadConfig } from "../config/environments.js";
import { flowSchema } from "../flows/schema.js";
const html = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:16px;background:#eef3fa;font:16px system-ui}button,input{padding:10px;max-width:100%;box-sizing:border-box}main{max-width:100%}</style><main id="app"></main><script>
const app=document.querySelector('#app');
async function start(){
 let saved=JSON.parse(sessionStorage.getItem('hexora.react.session')||'null');
 if(saved){const response=await fetch('/api/auth/profile',{headers:{authorization:'Bearer '+saved.accessToken}});if(response.ok){sessionStorage.setItem('hexora.react.business.harness-user','harness-business');app.innerHTML='<h1>Automation infrastructure harness</h1><p>Synthetic test page — not Hexora invoice validation</p><button>Create invoice</button>';return;}}
 app.innerHTML='<button>English</button><form><label>Email<input name="email" type="email"></label><label>Password<input name="password" type="password"></label><button>Sign in</button></form>';
 app.querySelector('form').onsubmit=async e=>{e.preventDefault();const form=new FormData(e.target);const r=await fetch('/api/auth/login',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(Object.fromEntries(form))});if(r.ok){sessionStorage.setItem('hexora.react.session',JSON.stringify(await r.json()));await start();}};
}start();</script></html>`;
export async function harness() {
  const tokens = new Set<string>();
  let logins = 0,
    writes = 0,
    marker = true;
  const server = createServer(async (req, res) => {
    const path = new URL(req.url!, "http://localhost").pathname;
    if (path === "/redirect") {
      res.writeHead(302, { location: "https://hexora.dev/" });
      res.end();
      return;
    }
    if (path === "/__automation/isolation") {
      res.setHeader("content-type", "application/json");
      res.end(
        JSON.stringify({
          environment: "local",
          environmentId: "harness-automation",
          syntheticOnly: marker,
          externalServicesDisabled: true,
          databaseName: "harness_automation",
          testAccountEmails: ["qa@example.test"],
          businessIds: ["harness-business"],
        }),
      );
      return;
    }
    if (path === "/api/auth/login" && req.method === "POST") {
      let body = "";
      for await (const chunk of req) body += chunk;
      if (
        body !==
        JSON.stringify({
          email: "qa@example.test",
          password: "synthetic-harness-only",
        })
      ) {
        res.writeHead(401);
        res.end("{}");
        return;
      }
      logins++;
      const token = randomUUID();
      tokens.add(token);
      res.setHeader("content-type", "application/json");
      res.end(JSON.stringify({ accessToken: token, refreshToken: token }));
      return;
    }
    if (path === "/api/auth/profile") {
      res.writeHead(
        tokens.has(req.headers.authorization?.replace("Bearer ", "") || "")
          ? 200
          : 401,
        { "content-type": "application/json" },
      );
      res.end("{}");
      return;
    }
    if (path.startsWith("/api/")) {
      if (req.method !== "GET") writes++;
      res.writeHead(404);
      res.end("{}");
      return;
    }
    res.setHeader("content-type", "text/html");
    res.end(html);
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  const address = server.address() as { port: number },
    origin = `http://127.0.0.1:${address.port}`;
  const config = loadConfig({
    AUTOMATION_BASE_URL: origin + "/hexora-react/",
    AUTOMATION_API_URL: origin,
    AUTOMATION_ALLOWED_ORIGINS: origin,
    AUTOMATION_ENVIRONMENT_ID: "harness-automation",
    AUTOMATION_EMAIL: "qa@example.test",
    AUTOMATION_PASSWORD: "synthetic-harness-only",
    AUTOMATION_BUSINESS_ID: "harness-business",
    AUTOMATION_CLIENT_ID: "harness-client",
    AUTOMATION_INVOICE_NUMBER: "HARNESS-001",
    AUTOMATION_EXECUTION_TIMEOUT_MS: "20000",
    AUTOMATION_NAVIGATION_TIMEOUT_MS: "3000",
    AUTOMATION_SCREENSHOT_DIR: "artifacts/harness/screenshots",
    AUTOMATION_REPORT_DIR: "artifacts/harness/reports",
  });
  return {
    config,
    origin,
    counts: () => ({ logins, writes }),
    expire: () => tokens.clear(),
    deny: () => {
      marker = false;
    },
    close: () =>
      new Promise<void>((r, j) => {
        server.close((e) => (e ? j(e) : r()));
        server.closeAllConnections();
      }),
  };
}
export const smokeFlow = flowSchema.parse({
  id: "harness",
  moduleId: "infrastructure",
  name: "Infrastructure harness — not Hexora integration",
  description:
    "Test runner plumbing with an authenticated synthetic test server",
  startRoute: "invoices",
  environments: ["local"],
  viewports: ["mobile", "tablet", "desktop"],
  requiredData: ["Harness server"],
  risk: "read-only-with-local-editor-state",
  enabled: true,
  steps: [
    { id: "navigate", action: "navigate", route: "invoices" },
    {
      id: "first",
      action: "screenshot",
      state: "Harness page",
      ready: { role: "button", name: "Create invoice" },
    },
    {
      id: "duplicate",
      action: "screenshot",
      state: "Exact duplicate harness page",
      ready: { role: "button", name: "Create invoice" },
    },
  ],
});
