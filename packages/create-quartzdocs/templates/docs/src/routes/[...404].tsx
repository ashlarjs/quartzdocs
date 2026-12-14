import { Title } from "@solidjs/meta";
import { httpStatus } from "@solidjs/web";
import { SiteHeader } from "quartzdocs";

export const route = { preload: () => httpStatus(404) };

export default function NotFound() {
  return (
    <div class="min-h-svh bg-background">
      <Title>Not found · __APP_TITLE__</Title>
      <SiteHeader />
      <main class="mx-auto flex max-w-2xl flex-col gap-4 px-6 pt-24">
        <p class="font-mono text-ui-xs text-muted-foreground">404</p>
        <h1 class="text-3xl font-semibold tracking-tight">Page not found</h1>
        <p class="text-muted-foreground">The page you requested does not exist.</p>
        <div>
          <a href="/docs" class="text-ui font-medium underline underline-offset-4">
            Back to docs
          </a>
        </div>
      </main>
    </div>
  );
}
