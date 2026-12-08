import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { buildOpenApi, discoverRoutes } from "../docs/openapi";
import { call, startTestServer, type TestServer } from "./helpers/testApp";

/**
 * The docs are only worth having if they cannot drift: every route the routers
 * declare has to be in them, and the guards have to be the ones on the route.
 */
const doc = buildOpenApi();

test("every route the routers declare is in the docs", () => {
  const routes = discoverRoutes();
  assert.ok(routes.length > 40, `expected the real routers, found ${routes.length} routes`);

  for (const route of routes) {
    const path = route.routePath.replace(/:([A-Za-z0-9_]+)/g, "{$1}");
    const operation = doc.paths[path]?.[route.method.toLowerCase()];
    assert.ok(operation, `${route.method} ${path} is missing from the docs`);
  }
});

test("an admin route is documented as needing an admin token", () => {
  const operation = doc.paths["/api/users/count"].get as { security?: unknown[]; description?: string };
  assert.deepEqual(operation.security, [{ bearerAuth: [] }]);
  assert.match(String(operation.description), /Admin only/);
});

test("the unsubscribe link is documented as a read and a confirm", () => {
  const path = doc.paths["/api/newsletter/unsubscribe/{token}"];
  assert.ok(path.get, "GET should describe the link");
  assert.ok(path.post, "POST should describe the confirm button");
  assert.equal((path.get as { security?: unknown[] }).security, undefined);
  assert.match(String((path.post as { description?: string }).description), /Public/);
});

test("the scheduled job is documented with its own secret", () => {
  const operation = doc.paths["/api/newsletter/cron/batch"].get as { security?: unknown[] };
  assert.deepEqual(operation.security, [{ cronSecret: [] }]);
});

test("a path with an open method and a guarded one labels each method on its own", () => {
  const securityOf = (path: string, method: string) =>
    (doc.paths[path]?.[method] as { security?: unknown[]; description?: string } | undefined);

  const categories = securityOf("/api/categories", "get");
  assert.equal(categories?.security, undefined, "GET /api/categories has no guard");
  assert.match(String(categories?.description), /Public/);
  assert.deepEqual(securityOf("/api/categories", "post")?.security, [{ bearerAuth: [] }]);

  const comments = securityOf("/api/comments", "get");
  assert.match(String(comments?.description), /Admin only/);
  assert.match(String(securityOf("/api/comments", "post")?.description), /signed-in reader/);

  const onePost = securityOf("/api/posts/{id}", "get");
  assert.equal(onePost?.security, undefined, "reading one post is public");
  assert.deepEqual(securityOf("/api/posts/{id}", "delete")?.security, [{ bearerAuth: [] }]);

  const profile = securityOf("/api/users/profile/{id}", "get");
  assert.equal(profile?.security, undefined, "a public profile has no guard");
  assert.match(String(securityOf("/api/users/profile/{id}", "put")?.description), /owner only/);
  assert.match(
    String(securityOf("/api/users/profile/{id}", "delete")?.description),
    /owner or an admin/
  );
});

test("a request body is described from the schema the route validates with", () => {
  const operation = doc.paths["/api/auth/register"].post as {
    requestBody?: { content?: Record<string, { schema?: Record<string, unknown> }> };
  };
  const schema = operation.requestBody?.content?.["application/json"]?.schema as {
    properties?: Record<string, Record<string, unknown>>;
    required?: string[];
  };
  assert.deepEqual(schema.required, ["username", "email", "password"]);
  assert.equal(schema.properties?.email?.format, "email");
  assert.equal(schema.properties?.username?.minLength, 2);
});

let server: TestServer;
before(async () => {
  server = await startTestServer();
});
after(async () => {
  await server.close();
});

test("the docs page is served with the endpoints on it", async () => {
  const page = await call(server.baseUrl, "/api-docs");
  assert.equal(page.status, 200);
  assert.match(page.contentType, /text\/html/);
  assert.match(String(page.body), /\/api\/newsletter\/unsubscribe\/\{token\}/);
  assert.match(String(page.body), /Blog API/);
});

test("the same description is served as OpenAPI JSON", async () => {
  const json = await call(server.baseUrl, "/api-docs/openapi.json");
  assert.equal(json.status, 200);
  assert.equal(json.body.openapi, "3.0.3");
  assert.ok(Object.keys(json.body.paths).length > 40);
});
