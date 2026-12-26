// Hono route for Google's Connected Apps domain check. The token comes from the
// Connected Console's google-connected-apps.json and goes in the
// GOOGLE_CONNECTED_APPS_TOKENS var (comma-separated); unset, it 404s. 200, no redirect.
app.get("/.well-known/google-connected-apps", (c) => {
  const tokens = (c.env.GOOGLE_CONNECTED_APPS_TOKENS ?? "").split(",").map((t) => t.trim()).filter(Boolean);
  return tokens.length ? c.json({ verification_tokens: tokens }) : c.json({ detail: "NOT_FOUND" }, 404);
});
