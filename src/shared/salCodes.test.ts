import { getSalCodesError, normalizeSalCodes } from "./salCodes";

test("normalizes SAL codes and preserves the spelling and order of their first entries", () => {
  expect(normalizeSalCodes(" SAL-01, sal-01, , SAL-02 ,SAL-03")).toBe("SAL-01, SAL-02, SAL-03");
  expect(getSalCodesError(" , ", true)).toBe("SAL Code is required");
  expect(getSalCodesError(" , ")).toBeUndefined();
});

test("accepts 200 characters across a list of codes with up to 50 characters each", () => {
  const codes = ["A".repeat(50), "B".repeat(50), "C".repeat(50), "D".repeat(44)].join(",");
  expect(normalizeSalCodes(codes)).toHaveLength(200);
  expect(getSalCodesError(codes)).toBeUndefined();
  expect(getSalCodesError(`${codes}D`)).toContain("200 characters");
  expect(getSalCodesError("A".repeat(51))).toContain("Each SAL code must be 50 characters");
});
