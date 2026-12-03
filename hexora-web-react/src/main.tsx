import { lazy, StrictMode, Suspense } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { TooltipProvider } from "@radix-ui/react-tooltip";
import { LocaleProvider } from "./i18n";
import { SessionProvider } from "./app/session";
import { State } from "./components/surfaces";
import { ApiError } from "./services/api";
import "./theme.css";
import "./mobile.css";
import "./components/workspace-layout.css";
import "./components/motion/motion.css";
import "./components/mobile-navigation.css";
import { ConfirmationViewport } from "./components/confirmation";
import { ToastViewport } from "./components/toast/toast-viewport";
import { MotionRuntime } from "./components/motion/motion";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      gcTime: 300_000,
      refetchOnWindowFocus: false,
      retry: (count, error) =>
        count < 1 && !(error instanceof ApiError && error.status < 500),
    },
    mutations: { retry: false },
  },
});
const Shell = lazy(() =>
  import("./app/shell").then((module) => ({ default: module.Shell })),
);
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <LocaleProvider>
        <TooltipProvider delayDuration={200}>
          {/* Workspace selection uses a synchronous external store. Commit URL changes
              synchronously too, including Back/Forward, instead of deferring them. */}
          <BrowserRouter basename={import.meta.env.BASE_URL} useTransitions={false}>
            <SessionProvider>
              <MotionRuntime />
              <Suspense fallback={<State>Hexora…</State>}>
                <Shell />
              </Suspense>
            </SessionProvider>
            <ToastViewport />
            <ConfirmationViewport />
          </BrowserRouter>
        </TooltipProvider>
      </LocaleProvider>
    </QueryClientProvider>
  </StrictMode>,
);
