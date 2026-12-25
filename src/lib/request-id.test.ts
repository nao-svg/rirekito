import { expect, it, vi } from "vitest";
import { z } from "zod";
import { createRequestIds } from "@/lib/request-id";

it("同じ内容の送り直しは同じ番号、内容を変えたら別の番号", () => {
  const id = createRequestIds();
  const first = id({ a: 1 });
  expect(id({ a: 1 })).toBe(first);
  expect(id({ a: 2 })).not.toBe(first);
});
it("randomUUID が無い古いスマホでも、正しい形の番号を作る", () => {
  vi.stubGlobal("crypto", { getRandomValues: crypto.getRandomValues.bind(crypto) });
  expect(z.uuid().safeParse(createRequestIds()("x")).success).toBe(true);
  vi.unstubAllGlobals();
});
