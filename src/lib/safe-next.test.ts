import { expect, it } from "vitest";
import { safeNext } from "./safe-next";

it("allows only addresses within the app", () => {
  expect(safeNext("/invite/abc?x=1")).toBe("/invite/abc?x=1");
  for (const bad of ["https://zly.sk", "//zly.sk", "/\\zly.sk", "/\t/zly.sk", "javascript:alert(1)", undefined, ["/a"]]) {
    expect(safeNext(bad), String(bad)).toBe("/today");
  }
});
