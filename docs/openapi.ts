import type { Router } from "express";
import type Joi from "joi";
import authRoute from "../routes/authRoute";
import usersRoute from "../routes/usersRoute";
import postsRoute from "../routes/postsRoute";
import commentsRoute from "../routes/commentsRoute";
import categoriesRoute from "../routes/categoriesRoute";
import passwordRoute from "../routes/passwordRoute";
import notificationsRoute from "../routes/notificationsRoute";
import newsletterRoute from "../routes/newsletterRoute";
import {
  verifyToken,
  verifyTokenAndAdmin,
  verifyTokenAndOnlyUser,
  verifyTokenAndAuthorization,
} from "../middlewares/verifyToken";
import cronAuth from "../middlewares/cronAuth";
import { ENDPOINT_DOCS } from "./endpoints";

/**
 * The API description is read from the code, not kept beside it: the routers
 * below are the real ones the app mounts, so a route that exists appears here
 * and a route that is deleted disappears. What a route's guards are is read
 * from the handlers actually attached to it, and a request body is described
 * from the Joi schema the handler validates with. Only the one-line summary
 * per endpoint is written by hand (`docs/endpoints.ts`).
 */
type RouteLayer = {
  route?: {
    path: string;
    methods: Record<string, boolean>;
    stack: { method?: string; handle: unknown }[];
  };
};

type Guard = "token" | "admin" | "owner" | "ownerOrAdmin" | "cron";

const MOUNTED: { mount: string; router: Router }[] = [
  { mount: "/api/auth", router: authRoute },
  { mount: "/api/users", router: usersRoute },
  { mount: "/api/posts", router: postsRoute },
  { mount: "/api/comments", router: commentsRoute },
  { mount: "/api/categories", router: categoriesRoute },
  { mount: "/api/password", router: passwordRoute },
  { mount: "/api/notifications", router: notificationsRoute },
  { mount: "/api/newsletter", router: newsletterRoute },
];

const GUARDS: [unknown, Guard][] = [
  [verifyToken, "token"],
  [verifyTokenAndAdmin, "admin"],
  [verifyTokenAndOnlyUser, "owner"],
  [verifyTokenAndAuthorization, "ownerOrAdmin"],
  [cronAuth, "cron"],
];

const guardsOf = (handlers: unknown[]): Guard[] =>
  GUARDS.filter(([fn]) => handlers.includes(fn)).map(([, guard]) => guard);

const paramsOf = (path: string): string[] =>
  [...path.matchAll(/:([A-Za-z0-9_]+)/g)].map((match) => match[1]);

/** `/api/posts/:id` in the routers, `/api/posts/{id}` in OpenAPI. */
const openApiPath = (path: string): string => path.replace(/:([A-Za-z0-9_]+)/g, "{$1}");

export type DiscoveredRoute = {
  method: string;
  /** The path as the router writes it, `:id` included. */
  routePath: string;
  params: string[];
  guards: Guard[];
};

/** Every route the routers actually declare, in the order they declare them. */
export const discoverRoutes = (): DiscoveredRoute[] => {
  const routes: DiscoveredRoute[] = [];
  for (const { mount, router } of MOUNTED) {
    const stack = (router as unknown as { stack?: RouteLayer[] }).stack ?? [];
    for (const layer of stack) {
      const route = layer.route;
      if (!route) continue;
      for (const method of Object.keys(route.methods)) {
        if (!route.methods[method]) continue;
        // A path can carry different handlers per method, so the guard on this
        // method is only the guard it declares itself: GET /api/categories is
        // open even though POST on the same path is an admin route.
        const handlers = route.stack
          .filter((entry) => entry.method === method)
          .map((entry) => entry.handle);
        const routePath = `${mount}${route.path === "/" ? "" : route.path}`;
        routes.push({
          method: method.toUpperCase(),
          routePath,
          params: paramsOf(routePath),
          guards: guardsOf(handlers),
        });
      }
    }
  }
  return routes;
};

/** The Joi schema of a request body, as the JSON Schema OpenAPI expects. */
const jsonSchemaOf = (schema: Joi.Schema): Record<string, unknown> => {
  const describe = schema.describe();
  return schemaNode(describe as unknown as SchemaDescription);
};

type SchemaDescription = {
  type?: string;
  flags?: { presence?: string; allow?: unknown[] };
  rules?: { name: string; args?: Record<string, unknown> }[];
  keys?: Record<string, SchemaDescription>;
  items?: SchemaDescription[];
};

const schemaNode = (node: SchemaDescription | undefined): Record<string, unknown> => {
  if (!node) return {};
  switch (node.type) {
    case "object": {
      const properties: Record<string, unknown> = {};
      const required: string[] = [];
      for (const [key, child] of Object.entries(node.keys ?? {})) {
        properties[key] = schemaNode(child);
        if (child.flags?.presence === "required") required.push(key);
      }
      return required.length
        ? { type: "object", properties, required }
        : { type: "object", properties };
    }
    case "string": {
      const out: Record<string, unknown> = { type: "string" };
      for (const rule of node.rules ?? []) {
        if (rule.name === "min") out.minLength = rule.args?.limit;
        if (rule.name === "max") out.maxLength = rule.args?.limit;
        if (rule.name === "length") {
          out.minLength = rule.args?.limit;
          out.maxLength = rule.args?.limit;
        }
        if (rule.name === "email") out.format = "email";
        if (rule.name === "hex") out.pattern = "^[0-9a-fA-F]*$";
      }
      if (node.flags?.allow?.includes(null)) out.nullable = true;
      return out;
    }
    case "number":
      return { type: "number" };
    case "boolean":
      return { type: "boolean" };
    case "array":
      return { type: "array", items: schemaNode(node.items?.[0]) };
    // joi-password-complexity describes itself by its own type name.
    case "passwordComplexity":
      return {
        type: "string",
        description:
          "8 to 26 characters with at least one lower-case letter, one upper-case letter, one number and one symbol.",
      };
    default:
      return {};
  }
};

const accessLine = (guards: Guard[]): string => {
  if (guards.includes("cron")) return "The scheduler only: the bearer token that matches CRON_SECRET.";
  if (guards.includes("admin")) return "Admin only.";
  if (guards.includes("owner")) return "The account owner only.";
  if (guards.includes("ownerOrAdmin")) return "The owner or an admin.";
  if (guards.includes("token")) return "A signed-in reader.";
  return "Public.";
};

const securityOf = (guards: Guard[]): Record<string, unknown>[] => {
  if (!guards.length) return [];
  if (guards.includes("cron")) return [{ cronSecret: [] }];
  return [{ bearerAuth: [] }];
};

const tagOf = (path: string): string => {
  const [, , tag] = path.split("/");
  return tag || "root";
};

const SUCCESS_TEXT: Record<number, string> = {
  200: "OK",
  201: "Created",
  202: "Accepted",
};

const responsesOf = (status: number, body: boolean, guards: Guard[]): Record<string, unknown> => {
  const responses: Record<string, unknown> = {
    [String(status)]: { description: SUCCESS_TEXT[status] ?? "OK" },
  };
  if (body) responses["400"] = { description: "The request body did not validate." };
  if (guards.includes("cron")) {
    responses["401"] = { description: "The secret does not match." };
    return responses;
  }
  if (guards.length) {
    responses["401"] = { description: "No token, or a token that is not valid any more." };
  }
  if (guards.some((guard) => guard === "admin" || guard === "owner" || guard === "ownerOrAdmin")) {
    responses["403"] = { description: "Signed in, but not allowed to do this." };
  }
  return responses;
};

export type OpenApiDoc = {
  openapi: string;
  info: { title: string; version: string; description: string };
  servers: { url: string }[];
  tags: { name: string }[];
  components: Record<string, unknown>;
  paths: Record<string, Record<string, unknown>>;
};

/** The whole description, built from the routers above. */
export const buildOpenApi = (): OpenApiDoc => {
  const paths: Record<string, Record<string, unknown>> = {};
  const tags = new Set<string>();

  for (const route of discoverRoutes()) {
    const doc = ENDPOINT_DOCS[`${route.method} ${route.routePath}`];
    const path = openApiPath(route.routePath);
    const tag = tagOf(path);
    tags.add(tag);

    const parameters = route.params.map((name) => ({
      name,
      in: "path",
      required: true,
      schema: { type: "string" },
    }));

    const operation: Record<string, unknown> = {
      tags: [tag],
      summary: doc?.summary ?? `${route.method} ${path}`,
      description: accessLine(route.guards),
      parameters,
      responses: responsesOf(doc?.status ?? 200, Boolean(doc?.body), route.guards),
    };

    const security = securityOf(route.guards);
    if (security.length) operation.security = security;

    if (doc?.body) {
      operation.requestBody = {
        required: true,
        content: {
          [doc.upload ? "multipart/form-data" : "application/json"]: {
            schema: jsonSchemaOf(doc.body),
          },
        },
      };
    } else if (doc?.upload) {
      operation.requestBody = {
        required: true,
        content: {
          "multipart/form-data": {
            schema: {
              type: "object",
              properties: { image: { type: "string", format: "binary" } },
              required: ["image"],
            },
          },
        },
      };
    }

    paths[path] = { ...(paths[path] ?? {}), [route.method.toLowerCase()]: operation };
  }

  return {
    openapi: "3.0.3",
    info: {
      title: "Blog API",
      version: "1.0.0",
      description:
        "The backend of the blog: posts, comments and replies, likes, follows, bookmarks, notifications, the newsletter, and the admin routes. Paths, methods and the guard on each route are read from the Express routers; request bodies are read from the Joi schemas in validation/schemas.ts.",
    },
    servers: [{ url: "/" }],
    tags: [...tags].sort().map((name) => ({ name })),
    components: {
      securitySchemes: {
        bearerAuth: {
          type: "http",
          scheme: "bearer",
          bearerFormat: "JWT",
          description: "The token POST /api/auth/login answers with.",
        },
        cronSecret: {
          type: "http",
          scheme: "bearer",
          description: "CRON_SECRET, which the Vercel schedule sends.",
        },
      },
    },
    paths,
  };
};
