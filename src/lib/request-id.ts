// 同じ内容の送り直しには同じ番号を付け、サーバー側で二重に保存しないようにする
export function createRequestIds() {
  let last = { content: "", id: "" };
  return (content: unknown): string => {
    const key = JSON.stringify(content);
    if (last.content !== key) last = { content: key, id: newId() };
    return last.id;
  };
}

function newId(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  // 古い iPhone には randomUUID が無い
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
