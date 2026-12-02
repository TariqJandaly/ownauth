import { HeadContent, Scripts, createRootRoute } from "@tanstack/react-router";
import { createServerFn } from "@tanstack/react-start";
import appCss from "../styles.css?url";
import { getConfig } from "@/lib/config";

/**
 * The deployment's brand colour is config, not code. Read it on the server and
 * inject it as --brand, which src/styles.css uses for --primary.
 */
const readBranding = createServerFn({ method: "GET" }).handler(() => {
  const { config } = getConfig();
  return { name: config.branding.name, accent: config.branding.accent };
});

export const Route = createRootRoute({
  beforeLoad: async () => ({ branding: await readBranding() }),
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "ownauth" },
    ],
    links: [{ rel: "stylesheet", href: appCss }],
  }),
  shellComponent: RootDocument,
});

function RootDocument({ children }: { children: React.ReactNode }) {
  const { branding } = Route.useRouteContext();

  return (
    <html lang="en">
      <head>
        <HeadContent />
        <title>{branding.name}</title>
        {/* one line, no build step: the config's accent becomes the theme */}
        <style>{`:root{--brand:${branding.accent}}`}</style>
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}
