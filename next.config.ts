import type { NextConfig } from "next";

const securityHeaders = [
  // HTTPS強制（Vercel本番のみ有効。プレビュー環境では無視される）
  {
    key: "Strict-Transport-Security",
    value: "max-age=63072000; includeSubDomains; preload",
  },
  // クリックジャッキング対策
  {
    key: "X-Frame-Options",
    value: "DENY",
  },
  // MIME sniffing対策
  {
    key: "X-Content-Type-Options",
    value: "nosniff",
  },
  // リファラ送信を最小限に
  {
    key: "Referrer-Policy",
    value: "strict-origin-when-cross-origin",
  },
  // ブラウザAPIのアクセス制限
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), interest-cohort=()",
  },
  // 埋め込み・送信先の書き換えを防ぐ（スクリプトの制限は、PDF 作成や計測を止めるおそれがあるので入れていない）
  {
    key: "Content-Security-Policy",
    value: "frame-ancestors 'none'; base-uri 'self'; form-action 'self'",
  },
];

const nextConfig: NextConfig = {
  async headers() {
    return [
      {
        source: "/:path*",
        headers: securityHeaders,
      },
    ];
  },
};

export default nextConfig;
