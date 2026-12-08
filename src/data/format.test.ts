import { fmtDate, fmtInrCompact, fmtInrFull, fmtMonth, fmtNum1, fmtQty } from "./format";

describe("format", () => {
  it("Indian grouping", () => {
    expect(fmtQty(1234567)).toBe("12,34,567");
    expect(fmtInrFull(48213540)).toBe("₹ 4,82,13,540");
  });
  it("crore and lakh", () => {
    expect(fmtInrCompact(48213540)).toBe("₹ 4.82 Cr");
    expect(fmtInrCompact(1240000)).toBe("₹ 12.4 L");
  });
  it("null is a dash, zero is 0", () => {
    expect(fmtQty(null)).toBe("–");
    expect(fmtQty(0)).toBe("0");
    expect(fmtNum1(undefined)).toBe("–");
  });
  it("dates", () => {
    expect(fmtDate("2025-12-31")).toBe("31 Dec 2025");
    expect(fmtMonth("2025-12")).toBe("Dec 25");
  });
});
