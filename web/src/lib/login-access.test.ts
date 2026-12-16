import { describe, expect, it } from "vitest";
import { ACCOUNT_BANNED_MESSAGE, INVALID_LOGIN_MESSAGE, getLoginErrorMessage } from "./login-access";

describe("login messages", () => {
  it("shows the support message for explicit ban responses", () => {
    expect(getLoginErrorMessage({ code: "user_banned", message: "User is banned" })).toBe(ACCOUNT_BANNED_MESSAGE);
    expect(getLoginErrorMessage({ message: "Account suspended" })).toBe(ACCOUNT_BANNED_MESSAGE);
  });
  it("offers support without revealing account status for generic credentials errors", () => {
    expect(getLoginErrorMessage({ code: "invalid_credentials", message: "Invalid login credentials" })).toBe(INVALID_LOGIN_MESSAGE);
    expect(getLoginErrorMessage({ message: "Invalid login credentials" })).toBe(INVALID_LOGIN_MESSAGE);
  });
  it("preserves unrelated errors", () => {
    expect(getLoginErrorMessage({ message: "Network request failed" })).toBe("Network request failed");
  });
});
