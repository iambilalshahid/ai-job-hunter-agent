import { Router } from "express";
import { buildOpenApiSpec } from "../../docs/openapi";

export const docsRouter = Router();

// Built once: the spec only changes when the code changes.
const spec = buildOpenApiSpec();

docsRouter.get("/openapi.json", (_req, res) => {
  res.json(spec);
});

// Swagger UI from a pinned CDN build, so the backend gains no runtime dependency.
const SWAGGER_UI = "https://cdn.jsdelivr.net/npm/swagger-ui-dist@5.17.14";
const page = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>AI Job Agent API</title>
  <link rel="stylesheet" href="${SWAGGER_UI}/swagger-ui.css" />
  <style>body { margin: 0; }</style>
</head>
<body>
  <div id="swagger"></div>
  <script src="${SWAGGER_UI}/swagger-ui-bundle.js" crossorigin></script>
  <script>
    window.ui = SwaggerUIBundle({
      url: "./docs/openapi.json",
      dom_id: "#swagger",
      deepLinking: true,
      persistAuthorization: true,
      withCredentials: true,
      tryItOutEnabled: true,
    });
  </script>
</body>
</html>`;

docsRouter.get("/", (req, res) => {
  // "/api/docs" without a trailing slash must still resolve "./docs/openapi.json" correctly.
  if (!req.originalUrl.split("?")[0]?.endsWith("/docs")) {
    res.redirect(301, "/api/docs");
    return;
  }
  res.type("html").send(page);
});
