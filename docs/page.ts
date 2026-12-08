import type { OpenApiDoc } from "./openapi";

/**
 * One page, no build step and nothing loaded from a CDN: the endpoints are
 * rendered from the description `buildOpenApi()` reads out of the routers.
 */
const escapeHtml = (value: string): string =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

type Operation = {
  tags?: string[];
  summary?: string;
  description?: string;
  parameters?: { name: string; in: string }[];
  requestBody?: {
    content?: Record<string, { schema?: SchemaNode }>;
  };
};

type SchemaNode = {
  type?: string;
  properties?: Record<string, SchemaNode>;
  required?: string[];
  format?: string;
};

/** "title (string, required), category (string, required)" from a body schema. */
const fieldsOf = (operation: Operation): string => {
  const content = operation.requestBody?.content ?? {};
  const [mediaType, media] = Object.entries(content)[0] ?? [];
  const properties = media?.schema?.properties;
  if (!mediaType || !properties) return "";
  const required = media?.schema?.required ?? [];
  const fields = Object.entries(properties).map(([name, field]) => {
    const type = field.format === "binary" ? "file" : (field.type ?? "value");
    return `${name} (${type}${required.includes(name) ? ", required" : ""})`;
  });
  const kind = mediaType === "multipart/form-data" ? "multipart form" : "JSON body";
  return `${kind}: ${fields.join(", ")}`;
};

const methodClass = (method: string): string => {
  switch (method) {
    case "get":
      return "get";
    case "post":
      return "post";
    case "put":
    case "patch":
      return "put";
    default:
      return "delete";
  }
};

export const renderDocsPage = (doc: OpenApiDoc): string => {
  const sections = doc.tags
    .map(({ name }) => {
      const rows: string[] = [];
      for (const [path, methods] of Object.entries(doc.paths)) {
        for (const [method, raw] of Object.entries(methods)) {
          const operation = raw as Operation;
          if (!operation.tags?.includes(name)) continue;
          const body = fieldsOf(operation);
          rows.push(`
            <tr>
              <td><span class="method ${methodClass(method)}">${escapeHtml(method.toUpperCase())}</span></td>
              <td><code>${escapeHtml(path)}</code></td>
              <td>
                <span class="summary">${escapeHtml(operation.summary ?? "")}</span>
                ${body ? `<span class="body">${escapeHtml(body)}</span>` : ""}
              </td>
              <td class="access">${escapeHtml(operation.description ?? "")}</td>
            </tr>`);
        }
      }
      if (!rows.length) return "";
      return `
        <section>
          <h2>${escapeHtml(name)}</h2>
          <table>
            <thead>
              <tr><th>Method</th><th>Path</th><th>What it does</th><th>Access</th></tr>
            </thead>
            <tbody>${rows.join("")}
            </tbody>
          </table>
        </section>`;
    })
    .join("");

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Blog API</title>
<style>
  :root { --ink: #1b1b1b; --muted: #5b5b5b; --accent: #0E5C4A; --line: #e6e6e3; --paper: #fbfbf9; }
  * { box-sizing: border-box; }
  body { margin: 0; background: var(--paper); color: var(--ink);
         font: 15px/1.6 -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; }
  .wrap { max-width: 1080px; margin: 0 auto; padding: 40px 20px 64px; }
  header { border-bottom: 1px solid var(--line); padding-bottom: 24px; margin-bottom: 8px; }
  h1 { font-size: 28px; margin: 0 0 8px; letter-spacing: -0.01em; }
  header p { color: var(--muted); margin: 0; max-width: 760px; }
  header a { color: var(--accent); }
  section { margin-top: 40px; }
  h2 { font-size: 13px; text-transform: uppercase; letter-spacing: 0.08em; color: var(--muted);
       margin: 0 0 12px; font-weight: 600; }
  table { width: 100%; border-collapse: collapse; background: #fff; border: 1px solid var(--line);
          border-radius: 12px; overflow: hidden; }
  thead th { text-align: left; font-size: 12px; text-transform: uppercase; letter-spacing: 0.06em;
             color: var(--muted); font-weight: 600; padding: 12px 14px; background: #f6f6f3;
             border-bottom: 1px solid var(--line); }
  td { padding: 14px; border-bottom: 1px solid var(--line); vertical-align: top; }
  tbody tr:last-child td { border-bottom: none; }
  code { font: 13px/1.5 ui-monospace, SFMono-Regular, Menlo, monospace; }
  .method { display: inline-block; min-width: 62px; text-align: center; padding: 3px 8px;
            border-radius: 999px; font: 600 11px/1.6 ui-monospace, SFMono-Regular, Menlo, monospace;
            letter-spacing: 0.04em; color: #fff; }
  .method.get { background: #0E5C4A; }
  .method.post { background: #1F5FA8; }
  .method.put { background: #8A5B12; }
  .method.delete { background: #8E2B2B; }
  .summary { display: block; }
  .body { display: block; color: var(--muted); font-size: 13px; margin-top: 4px; }
  .access { color: var(--muted); font-size: 13px; white-space: nowrap; }
  footer { margin-top: 40px; color: var(--muted); font-size: 13px; }
  @media (max-width: 720px) {
    .access { white-space: normal; }
    thead { display: none; }
    td { display: block; border-bottom: none; padding: 4px 14px; }
    tbody tr { display: block; border-bottom: 1px solid var(--line); padding: 10px 0; }
  }
</style>
</head>
<body>
  <div class="wrap">
    <header>
      <h1>Blog API</h1>
      <p>
        Every route below is read from the Express routers this API mounts, and each
        request body is read from the Joi schema that route validates with.
        The same description is available as
        <a href="/api-docs/openapi.json">OpenAPI JSON</a>.
      </p>
    </header>
    <main>${sections}
    </main>
    <footer>Blog API, version ${escapeHtml(doc.info.version)}.</footer>
  </div>
</body>
</html>`;
};
