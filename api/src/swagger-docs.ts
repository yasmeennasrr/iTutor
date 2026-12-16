export function swaggerDocsHtml() {
  const config = JSON.stringify({
    url: process.env.SUPABASE_URL ?? "",
    key: process.env.SUPABASE_PUBLISHABLE_KEY ?? "",
  }).replace(/</g, "\\u003c");

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>iLearn API Documentation</title>
    <link rel="stylesheet" href="https://unpkg.com/swagger-ui-dist@5.32.6/swagger-ui.css" />
    <style>
      .ilearn-auth { font: 15px system-ui, sans-serif; background: #f5efff; color: #312342; padding: 18px 24px; }
      .ilearn-auth form { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; margin-top: 10px; }
      .ilearn-auth input, .ilearn-auth button { font: inherit; padding: 9px 12px; border: 1px solid #cdbbe2; border-radius: 8px; }
      .ilearn-auth button { cursor: pointer; background: #7040ac; color: white; }
      .ilearn-auth p { margin: 8px 0 0; }
    </style>
  </head>
  <body>
    <section class="ilearn-auth" aria-label="Sign in to test protected endpoints">
      <strong>iLearn API · Account access</strong>
      <form id="api-login">
        <input id="api-email" type="email" autocomplete="username" placeholder="iLearn email" aria-label="Email" required />
        <input id="api-password" type="password" autocomplete="current-password" placeholder="Password" aria-label="Password" required />
        <button type="submit">Sign in to Swagger</button>
        <button id="api-logout" type="button" hidden>Sign out</button>
      </form>
      <p id="api-login-status" role="status">Public endpoints are available without signing in.</p>
    </section>
    <div id="swagger-ui"></div>
    <script src="https://unpkg.com/swagger-ui-dist@5.32.6/swagger-ui-bundle.js"></script>
    <script>
      const config = ${config};
      window.onload = () => {
        window.ui = SwaggerUIBundle({ url: "/openapi.json", dom_id: "#swagger-ui", deepLinking: true, persistAuthorization: false });
        const form = document.getElementById("api-login");
        const password = document.getElementById("api-password");
        const status = document.getElementById("api-login-status");
        const logout = document.getElementById("api-logout");
        form.addEventListener("submit", async (event) => {
          event.preventDefault();
          if (!config.url || !config.key) { status.textContent = "Account sign-in is unavailable."; return; }
          const submit = form.querySelector('button[type="submit"]');
          submit.disabled = true;
          try {
            const response = await fetch(config.url.replace(/\\/$/, "") + "/auth/v1/token?grant_type=password", {
              method: "POST",
              headers: { "Content-Type": "application/json", apikey: config.key },
              body: JSON.stringify({ email: document.getElementById("api-email").value, password: password.value })
            });
            const session = await response.json();
            if (!response.ok || !session.access_token) throw new Error("Sign-in failed. Check your iLearn credentials.");
            window.ui.preauthorizeApiKey("supabaseBearer", session.access_token);
            status.textContent = "Signed in. Protected requests use this account.";
            logout.hidden = false;
          } catch (error) {
            status.textContent = error instanceof Error ? error.message : "Sign-in failed. Please try again.";
          } finally {
            password.value = "";
            submit.disabled = false;
          }
        });
        logout.addEventListener("click", () => {
          window.ui.authActions.logout(["supabaseBearer"]);
          logout.hidden = true;
          status.textContent = "Signed out. Public endpoints remain available.";
        });
      };
    </script>
  </body>
</html>`;
}
