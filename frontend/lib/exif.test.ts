import { describe, expect, it, vi } from "vitest";
import { readFileDate, groupFilesByDate, fileToDateString } from "@/lib/exif";

vi.mock("exifr");

describe("fileToDateString", () => {
  it("returns local-date string from lastModified when no EXIF (sync fallback)", () => {
    const file = new File(["x"], "photo.jpg", {
      type: "image/jpeg",
      lastModified: new Date("2026-04-07T10:00:00Z").getTime(),
    });
    const result = fileToDateString(file.lastModified);
    expect(result).toBe("2026-04-07");
  });
});

describe("readFileDate", () => {
  it("falls back to lastModified when exifr throws", async () => {
    const exifr = await import("exifr");
    vi.mocked(exifr.default.parse).mockRejectedValueOnce(new Error("no EXIF"));
    const file = new File(["x"], "photo.jpg", {
      type: "image/jpeg",
      lastModified: new Date("2026-04-07T10:00:00Z").getTime(),
    });
    expect(await readFileDate(file)).toBe("2026-04-07");
  });
});

describe("groupFilesByDate", () => {
  it("groups files with the same date into one bucket", () => {
    const makeFile = (name: string, ms: number) =>
      new File(["x"], name, { type: "image/jpeg", lastModified: ms });

    const day1ms = new Date("2026-04-07T09:00:00Z").getTime();
    const day2ms = new Date("2026-04-08T15:00:00Z").getTime();

    const files = [
      { file: makeFile("a.jpg", day1ms), date: "2026-04-07" },
      { file: makeFile("b.jpg", day1ms), date: "2026-04-07" },
      { file: makeFile("c.jpg", day2ms), date: "2026-04-08" },
    ];

    const buckets = groupFilesByDate(files);
    expect(buckets).toHaveLength(2);
    expect(buckets[0].date).toBe("2026-04-08"); // newest first
    expect(buckets[0].files).toHaveLength(1);
    expect(buckets[1].date).toBe("2026-04-07");
    expect(buckets[1].files).toHaveLength(2);
  });

  it("returns empty array for empty input", () => {
    expect(groupFilesByDate([])).toEqual([]);
  });
});
