// @ts-expect-error -- bun:test types are provided by Bun at runtime; the website package does not depend on @types/bun
import { expect, test } from "bun:test";
import { quoteViewState } from "./quote-state";

test("quoted and unexpired is open", () => {
  expect(quoteViewState({ status: "quoted", expires_at: "2027-01-24T00:00:00Z" }, new Date("2026-12-24"))).toBe("open");
});
test("quoted past expiry shows expired", () => {
  expect(quoteViewState({ status: "quoted", expires_at: "2026-12-01T00:00:00Z" }, new Date("2026-12-24"))).toBe("expired");
});
test("decided states show themselves", () => {
  expect(quoteViewState({ status: "accepted", expires_at: null }, new Date())).toBe("accepted");
  expect(quoteViewState({ status: "declined", expires_at: null }, new Date())).toBe("declined");
});
test("stored expired status shows expired", () => {
  expect(quoteViewState({ status: "expired", expires_at: null }, new Date("2026-12-24"))).toBe("expired");
  expect(quoteViewState({ status: "expired", expires_at: "2027-01-24T00:00:00Z" }, new Date("2026-12-24"))).toBe("expired");
});
test("converted and pending map to themselves", () => {
  expect(quoteViewState({ status: "converted", expires_at: null }, new Date())).toBe("converted");
  expect(quoteViewState({ status: "pending", expires_at: null }, new Date())).toBe("pending");
});
test("quoted at exact expiry moment is still open", () => {
  expect(
    quoteViewState(
      { status: "quoted", expires_at: "2026-12-24T00:00:00Z" },
      new Date("2026-12-24T00:00:00Z"),
    ),
  ).toBe("open");
});
test("quoted without a valid expiry is expired", () => {
  expect(quoteViewState({ status: "quoted", expires_at: null }, new Date("2026-12-24"))).toBe("expired");
  expect(quoteViewState({ status: "quoted", expires_at: "not-a-date" }, new Date("2026-12-24"))).toBe("expired");
});
test("unknown statuses are defensively treated as not open", () => {
  const state = quoteViewState({ status: "mystery", expires_at: "2027-01-24T00:00:00Z" }, new Date("2026-12-24"));
  expect(state).not.toBe("open");
  expect(state).toBe("pending");
});
