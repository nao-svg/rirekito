"use client";

import { useCallback, useEffect, useRef, useState } from "react";

/**
 * 入力が足りないとき、スマホではお知らせが画面の外に出て気づけない。
 * showFirstError を呼ぶと、エラーの表示後に、formRef の中で最初の role="alert" の欄まで動かして入力できる状態にする。
 */
export function useScrollToFirstError() {
  const formRef = useRef<HTMLDivElement>(null);
  const [scrollKey, setScrollKey] = useState(0);

  useEffect(() => {
    if (scrollKey === 0) return;
    const field = formRef.current?.querySelector('[role="alert"]')?.parentElement;
    field?.querySelector<HTMLElement>("input, select")?.focus({ preventScroll: true });
    field?.scrollIntoView({ block: "center", behavior: "auto" });
  }, [scrollKey]);

  const showFirstError = useCallback(() => setScrollKey((k) => k + 1), []);
  return { formRef, showFirstError };
}
