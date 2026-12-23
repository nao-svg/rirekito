"use client";

import { Analytics } from "@vercel/analytics/next";
import { redactEvent } from "@/lib/funnel";

// URL の ? 以降には何が書かれているか分からないので、取り除いてから送る（流入元は funnel.ts の ref で数える）
export default function SiteAnalytics() {
  return <Analytics beforeSend={redactEvent} />;
}
