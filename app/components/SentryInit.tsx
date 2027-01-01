"use client";

import { useEffect } from "react";
import { initWebSentry } from "../lib/sentry-client";

export default function SentryInit() {
  useEffect(() => {
    void initWebSentry();
  }, []);

  return null;
}
