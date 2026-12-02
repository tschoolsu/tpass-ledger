import { describe, expect, it } from "vitest";
import { termWritable } from "./today";

describe("termWritable", () => {
  it("目前與未來學期可寫，結束當天仍可寫", () => {
    expect(termWritable({ end: "2027-01-31" }, "2026-12-02")).toBe(true);
    expect(termWritable({ end: "2027-07-31" }, "2026-12-02")).toBe(true);
    expect(termWritable({ end: "2026-12-02" }, "2026-12-02")).toBe(true);
  });
  it("已結束的學期唯讀", () => {
    expect(termWritable({ end: "2026-07-31" }, "2026-12-02")).toBe(false);
  });
});
