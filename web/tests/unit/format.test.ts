import { describe, expect, it } from "vitest";
import { formatDay, formatTime, initials, nzd } from "@/lib/format";

describe("Formatting (src/lib/format.ts)", () => {
  it("UT-FMT-01 prices are NZD with cents", () => {
    expect(nzd(59)).toBe("$59.00");
    expect(nzd(39.5)).toBe("$39.50");
  });

  it("UT-FMT-02 times are shown in New Zealand time, whatever the server's time zone", () => {
    // 20:30 UTC on 2 Dec = 9:30 am on 3 Dec in NZ (daylight time, UTC+13)
    expect(formatTime("2026-12-02T20:30:00.000Z")).toMatch(/9:30\s?am/i);
    expect(formatDay("2026-12-02T20:30:00.000Z")).toMatch(/3 Dec/);
  });

  it("UT-FMT-03 initials ignore the Dr title and handle macrons", () => {
    expect(initials("Dr Aroha Ngata")).toBe("AN");
    expect(initials("Whetū Tāne-Smith")).toBe("WT");
  });
});
