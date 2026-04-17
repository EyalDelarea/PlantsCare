import { formatHebrewDate, formatPhotoDateLabel, relativeDays, routeSection } from "@/lib/utils";

describe("utils", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-04-07T12:00:00.000Z"));
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("formats relative days from the current clock", () => {
    expect(relativeDays("2026-04-05T12:00:00.000Z")).toBe("לפני יומיים");
    expect(relativeDays("2026-04-06T12:00:00.000Z")).toBe("לפני יום");
  });

  it("prefers the capture date for photo labels", () => {
    expect(
      formatPhotoDateLabel({
        capture_date: "2026-04-07",
        uploaded_at: "2026-04-01T08:00:00.000Z",
      }),
    ).toBe(formatHebrewDate("2026-04-07"));
  });

  it("falls back to the upload timestamp when capture date is missing", () => {
    expect(
      formatPhotoDateLabel({
        capture_date: null,
        uploaded_at: "2026-04-07T08:25:39.742454",
      }),
    ).toBe(formatHebrewDate("2026-04-07T08:25:39.742454"));
  });

  it("maps app paths to shell sections", () => {
    expect(routeSection("/compare?plant=white-chrysanthemum")).toBe("compare");
    expect(routeSection("/plants/white-chrysanthemum")).toBe("plants");
    expect(routeSection("/dashboard")).toBe("dashboard");
    expect(routeSection("/settings")).toBe("settings");
  });
});
