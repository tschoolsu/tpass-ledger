import { describe, expect, it } from "vitest";
import { clearedKeys, diffById } from "./diff";

describe("diffById", () => {
  const a = { id: "a", n: 1 };
  const b = { id: "b", n: 2 };
  it("分出新增、更新、刪除，內容相同的不動", () => {
    const d = diffById([a, b], [{ id: "a", n: 1 }, { id: "b", n: 3 }, { id: "c", n: 0 }]);
    expect(d.created.map((x) => x.id)).toEqual(["c"]);
    expect(d.updated.map((x) => x.after)).toEqual([{ id: "b", n: 3 }]);
    expect(d.deleted).toEqual([]);
  });
  it("欄位順序不同、undefined 欄位不算變更", () => {
    const d = diffById([{ id: "a", x: 1, y: 2 }], [{ y: 2, id: "a", x: 1, z: undefined }]);
    expect(d.updated).toEqual([]);
  });
  it("巢狀物件與陣列內容改變要偵測到", () => {
    const d = diffById([{ id: "a", items: [{ q: 1 }] }], [{ id: "a", items: [{ q: 2 }] }]);
    expect(d.updated).toHaveLength(1);
  });
  it("不見的列算刪除", () => {
    expect(diffById([a, b], [a]).deleted).toEqual([b]);
  });
});

describe("clearedKeys", () => {
  it("新物件拿掉的欄位要清空", () => {
    expect(clearedKeys({ id: "a", note: "x", n: 1 }, { id: "a", n: 1 })).toEqual(["note"]);
  });
});
