import { describe, expect, it } from "vitest";
import { formatSwimTime, getErrorMessage, parseSwimTime } from "./swimming";

describe("parseSwimTime", () => {
  it("parses times with and without minutes as centiseconds", () => {
    expect(parseSwimTime("1:31,91")).toBe(9191);
    expect(parseSwimTime("52,24")).toBe(5224);
  });

  it("rejects malformed, overflowing, and zero times", () => {
    expect(parseSwimTime("1:60,00")).toBeNull();
    expect(parseSwimTime("60,00")).toBeNull();
    expect(parseSwimTime("0:00,00")).toBeNull();
    expect(parseSwimTime("52.24")).toBeNull();
  });
});

describe("formatSwimTime", () => {
  it("formats centiseconds with Polish decimal commas", () => {
    expect(formatSwimTime(9191)).toBe("1:31,91");
    expect(formatSwimTime(5224)).toBe("52,24");
  });
});

describe("getErrorMessage", () => {
  it("keeps plain string errors returned by Tauri plugins", () => {
    expect(getErrorMessage("Could not fetch a valid release JSON from the remote")).toBe(
      "Could not fetch a valid release JSON from the remote",
    );
    expect(getErrorMessage(new Error("Błąd zapisu"))).toBe("Błąd zapisu");
    expect(getErrorMessage("  ")).toBe("Wystąpił nieznany błąd.");
    expect(getErrorMessage({ code: 1 })).toBe("Wystąpił nieznany błąd.");
  });
});
