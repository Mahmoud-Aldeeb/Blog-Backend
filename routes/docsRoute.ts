import { Router } from "express";
import { buildOpenApi, type OpenApiDoc } from "../docs/openapi";
import { renderDocsPage } from "../docs/page";

const router = Router();

/**
 * Built once per runtime: the routers and schemas do not change while the
 * process is up, and Vercel reuses the instance between requests.
 */
let cached: OpenApiDoc | null = null;
const describe = (): OpenApiDoc => {
  if (!cached) cached = buildOpenApi();
  return cached;
};

/** GET /api-docs — the page a reader opens. */
router.get("/", (_req, res) => {
  // The page is one document with its styles inline, so nothing is loaded from
  // anywhere else. The CSP below says exactly that.
  res.setHeader("Content-Security-Policy", "default-src 'none'; style-src 'unsafe-inline'");
  res.type("html").send(renderDocsPage(describe()));
});

/** GET /api-docs/openapi.json — the same description, for tooling. */
router.get("/openapi.json", (_req, res) => {
  res.status(200).json(describe());
});

export default router;
