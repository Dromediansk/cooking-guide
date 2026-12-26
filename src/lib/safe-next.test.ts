import { expect, it } from "vitest";
import { safeNext } from "./safe-next";

it("pustí len adresy v rámci appky", () => {
  expect(safeNext("/pozvanka/abc?x=1")).toBe("/pozvanka/abc?x=1");
  for (const bad of ["https://zly.sk", "//zly.sk", "/\\zly.sk", "/\t/zly.sk", "javascript:alert(1)", undefined, ["/a"]]) {
    expect(safeNext(bad), String(bad)).toBe("/dnes");
  }
});
