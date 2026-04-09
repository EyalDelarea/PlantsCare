import exifr from "exifr";

export interface FileWithDate {
  file: File;
  date: string; // YYYY-MM-DD
}

export interface DayBucket {
  date: string; // YYYY-MM-DD
  files: FileWithDate[];
}

/** Convert a lastModified timestamp (ms since epoch) to a YYYY-MM-DD string using local time. */
export function fileToDateString(lastModified: number): string {
  const d = new Date(lastModified);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/**
 * Read the EXIF DateTimeOriginal from a File.
 * Falls back to file.lastModified if EXIF is unavailable.
 */
export async function readFileDate(file: File): Promise<string> {
  try {
    const tags = await exifr.parse(file, ["DateTimeOriginal"]);
    if (tags?.DateTimeOriginal instanceof Date) {
      // EXIF timestamps are local time — use local date components to avoid UTC off-by-one
      return fileToDateString(tags.DateTimeOriginal.getTime());
    }
  } catch {
    // EXIF unavailable — fall through to lastModified
  }
  return fileToDateString(file.lastModified);
}

/**
 * Given an array of {file, date} pairs, group into DayBucket[] sorted newest-first.
 */
export function groupFilesByDate(files: FileWithDate[]): DayBucket[] {
  const map = new Map<string, FileWithDate[]>();
  for (const entry of files) {
    const existing = map.get(entry.date) ?? [];
    map.set(entry.date, [...existing, entry]);
  }
  return Array.from(map.entries())
    .sort(([a], [b]) => (a < b ? 1 : -1)) // newest first
    .map(([date, files]) => ({ date, files }));
}

/**
 * Read dates for all files concurrently, then group.
 */
export async function readAndGroupFiles(rawFiles: File[]): Promise<DayBucket[]> {
  const withDates = await Promise.all(
    rawFiles.map(async (file) => ({
      file,
      date: await readFileDate(file),
    }))
  );
  return groupFilesByDate(withDates);
}
