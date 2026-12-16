export interface LyricLine {
  time: number | null; // seconds; null for plain (untimed) lyrics
  text: string;
}

export interface ParsedLyrics {
  synced: boolean; // true when the file had [mm:ss.xx] timestamps (LRC)
  lines: LyricLine[];
}

// Matches [mm:ss], [mm:ss.xx], [mm:ss.xxx] and [mm:ss:xx]
const TIME_TAG = /\[(\d{1,2}):(\d{2})(?:[.:](\d{1,3}))?\]/g;
// Matches LRC metadata tags such as [ar:Artist], [ti:Title], [length:03:20]
const META_TAG = /^\[[a-z]+:.*\]$/i;

export function parseLyrics(raw: string): ParsedLyrics {
  const lines: LyricLine[] = [];
  let synced = false;

  for (const rawLine of raw.replace(/^﻿/, '').split(/\r?\n/)) {
    const tags = [...rawLine.matchAll(TIME_TAG)];
    const text = rawLine.replace(TIME_TAG, '').trim();

    if (tags.length > 0) {
      synced = true;
      // One line can carry several timestamps (a repeated chorus)
      for (const t of tags) {
        const fraction = t[3] ? Number(t[3].padEnd(3, '0')) / 1000 : 0;
        lines.push({ time: Number(t[1]) * 60 + Number(t[2]) + fraction, text });
      }
    } else if (text && !META_TAG.test(text)) {
      lines.push({ time: null, text });
    }
  }

  

  if (synced) {
    return {
      synced,
      lines: lines
        .filter((l) => l.time !== null)
        .sort((a, b) => (a.time as number) - (b.time as number)),
    };
  }
  return { synced, lines };
}
