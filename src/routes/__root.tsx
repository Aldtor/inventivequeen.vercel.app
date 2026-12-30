import { CottonEdge } from "@/components/site/Atelier";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  useLocation,
  HeadContent,
  Scripts,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";

import { RoyalNotFoundContent } from "./404";
import { SiteLayout } from "../components/site/SiteLayout";
import { useAuth } from "../lib/auth";
import { AuthProvider } from "../lib/auth-provider";
import { ProductsProvider } from "../lib/products-provider";
import { QueenieHost } from "../components/site/QueenieChat";
import { Toaster } from "../components/ui/sonner";

function NotFoundComponent() {
  return (
    <SiteLayout>
      <RoyalNotFoundContent />
    </SiteLayout>
  );
}

function ErrorComponent({ error, reset }: { error: unknown; reset: () => void }) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">
          This page didn't load
        </h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Something went wrong on our end. You can try refreshing or head back home.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            Try again
          </button>
          <a
            href="/"
            className="inline-flex items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent"
          >
            Go home
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  loader: async ({ location }) => {
    if (
      !import.meta.env.SSR ||
      !/^\/(?:dolls|flowers|characters|product\/[^/]+)?\/?$/.test(location.pathname)
    )
      return null;
    const { initialCatalog } = await import("../server/catalog");
    return initialCatalog();
  },
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Inventive Queen India | Handmade Crochet Gifts, Dolls & Flowers" },
      {
        name: "description",
        content:
          "Shop handmade crochet gifts across India from Inventive Queen: custom crochet dolls, amigurumi plushies, everlasting flower bouquets and personalised keepsakes, made to order.",
      },
      { name: "author", content: "Inventive Queen" },
      { name: "google-site-verification", content: "prNZtys9kFaCZaTE1DrrugEEJnzuXtnK8OWvsEbJwjs" },
      { property: "og:site_name", content: "Inventive Queen" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", type: "image/png", href: "/favicon.png" },
      { rel: "icon", type: "image/svg+xml", sizes: "any", href: "/queenie.svg" },
    ],
  }),

  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        <CottonEdge />
        {children}
        <Scripts />
      </body>
    </html>
  );
}

// Reset account-specific forms and pending requests on an identity change.
// The shop, product catalogue and cart survive routine token refreshes.
function AccountOutlet() {
  const { user } = useAuth();
  const privateView = useLocation({
    select: ({ pathname }) => /^\/(admin|profile|orders|success|checkout)\/?$/.test(pathname),
  });
  return <Outlet key={privateView ? (user?.id ?? "guest") : "public"} />;
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();
  const initialRows = Route.useLoaderData();

  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <ProductsProvider initialRows={initialRows}>
          <QueenieHost>
            <AccountOutlet />
          </QueenieHost>
          <Toaster position="top-center" richColors closeButton />
        </ProductsProvider>
      </AuthProvider>
    </QueryClientProvider>
  );
}
