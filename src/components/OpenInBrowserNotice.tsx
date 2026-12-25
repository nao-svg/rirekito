"use client";

import { useState } from "react";
import type { SnsApp } from "@/lib/in-app-browser";

interface Props {
  app: SnsApp;
  url: string;
}

// SNSアプリの中では PDF を保存できないことがあるので、入力を始める前に Safari や Chrome へ案内する
export default function OpenInBrowserNotice({ app, url }: Props) {
  const [copied, setCopied] = useState<"yes" | "failed" | null>(null);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied("yes");
    } catch {
      // アプリによってはコピーが止められるので、下の欄から手でコピーしてもらう
      setCopied("failed");
    }
  };

  return (
    <div className="mb-6 rounded-xl border border-amber-200 bg-amber-50 px-4 py-4 text-sm leading-relaxed text-amber-900 space-y-3">
      <p className="font-bold">入力する前に、SafariかChromeで開いてください</p>
      <p>
        {app}の中では、完成したPDFを保存できないことがあります。診断の結果は引き継がれるので、やり直しは不要です。
      </p>
      <button
        type="button"
        onClick={copy}
        className="w-full min-h-11 rounded-xl bg-blue-600 px-4 py-3 font-bold text-white hover:bg-blue-700 transition"
      >
        リンクをコピー
      </button>
      <p role="status" className="text-xs empty:hidden">
        {copied === "yes" && "コピーしました。SafariかChromeを開いて、アドレス欄に貼り付けてください。"}
        {copied === "failed" && "コピーできませんでした。下のリンクを長押しして、コピーしてください。"}
      </p>
      {copied === "failed" && (
        <input
          readOnly
          value={url}
          aria-label="引き継ぎ用のリンク"
          onFocus={(e) => e.target.select()}
          className="w-full rounded-lg border border-amber-300 bg-white px-3 py-2 text-base text-gray-900"
        />
      )}
      <p className="text-xs">右上などのメニューに「ブラウザで開く」があれば、そこからでも開けます。</p>
    </div>
  );
}
