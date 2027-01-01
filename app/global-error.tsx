"use client";

import { useEffect } from "react";
import { captureClientError, initWebSentry } from "./lib/sentry-client";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    void initWebSentry().then(() => {
      captureClientError(error, { boundary: "global", digest: error.digest });
    });
  }, [error]);

  return (
    <html lang="en" className="h-full antialiased">
      <body className="flex min-h-full flex-col items-center justify-center bg-zinc-50 px-6 py-12 font-sans text-zinc-900 dark:bg-black dark:text-zinc-50">
        <div className="w-full max-w-md rounded-2xl bg-white p-8 text-center shadow-lg dark:bg-zinc-900">
          <h2 className="mb-3 text-2xl font-bold">Something went wrong</h2>
          <p className="mb-6 text-zinc-600 dark:text-zinc-400">
            An unexpected error occurred. Try reloading the page.
          </p>
          <button
            type="button"
            onClick={() => reset()}
            className="rounded-lg bg-zinc-900 px-5 py-2.5 font-medium text-white transition-colors hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
          >
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
