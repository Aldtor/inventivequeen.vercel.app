import { createServerOnlyFn } from "@tanstack/react-start";
import { getRequestHeader } from "@tanstack/react-start/server";
import { QueryClient } from "@tanstack/react-query";
import { createRouter } from "@tanstack/react-router";
import { routeTree } from "./routeTree.gen";

const documentNonce = createServerOnlyFn(() => getRequestHeader("x-iq-script-nonce"));

export const getRouter = () => {
  const queryClient = new QueryClient();
  const nonce = import.meta.env.SSR ? documentNonce() : undefined;

  const router = createRouter({
    routeTree,
    ...(nonce ? { ssr: { nonce } } : {}),
    context: { queryClient },
    scrollRestoration: true,
    defaultPreloadStaleTime: 0,
  });

  return router;
};
