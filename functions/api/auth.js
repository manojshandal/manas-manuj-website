export async function onRequest(context) {
  const { env } = context;
  const client_id = env.GITHUB_CLIENT_ID;

  if (!client_id) {
    return new Response("Missing GITHUB_CLIENT_ID", { status: 500 });
  }

  const redirectUrl = new URL("https://github.com/login/oauth/authorize");
  redirectUrl.searchParams.set("client_id", client_id);
  redirectUrl.searchParams.set("redirect_uri", "https://manasmanuj.in/api/callback");
  redirectUrl.searchParams.set("scope", "repo user");
  redirectUrl.searchParams.set(
    "state",
    crypto.getRandomValues(new Uint8Array(12)).join("")
  );

  return Response.redirect(redirectUrl.href, 302);
}
