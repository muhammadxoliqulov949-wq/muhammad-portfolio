/**
 * GitHub "puls" — profildagi GitHub akkauntidagi eng so'nggi commit.
 *
 * Ochiq GitHub API (token kerak emas): avval oxirgi push qilingan repo, keyin
 * uning oxirgi commiti. Natija 30 daqiqa keshlanadi, shuning uchun API
 * limitiga (soatiga 60 so'rov) yetib bormaydi. Har qanday xato yoki 2.5 s'dan
 * ortiq kutish → `null`, sahifa bu qatorsiz chiziladi.
 */
import type { Locale } from "./i18n-core";

export type Pulse = { repo: string; message: string; url: string; ago: string };

const API = "https://api.github.com";
const HEADERS = { Accept: "application/vnd.github+json", "User-Agent": "portfolio-site" };

/** "https://github.com/user" yoki "@user" yoki "user" → "user" */
export function githubUser(value?: string | null): string | null {
  if (!value) return null;
  const m = /(?:github\.com\/)?@?([A-Za-z0-9](?:[A-Za-z0-9-]{0,38}))\/?$/.exec(value.trim());
  return m ? m[1] : null;
}

async function get<T>(path: string): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    headers: HEADERS,
    next: { revalidate: 1800 },
    signal: AbortSignal.timeout(2500),
  });
  if (!res.ok) throw new Error(`GitHub ${res.status}`);
  return (await res.json()) as T;
}

function ago(iso: string, locale: Locale): string {
  const diff = (new Date(iso).getTime() - Date.now()) / 1000;
  const rtf = new Intl.RelativeTimeFormat(locale === "uz" ? "uz" : locale, { numeric: "auto" });
  const steps: [Intl.RelativeTimeFormatUnit, number][] = [
    ["year", 31536000],
    ["month", 2592000],
    ["week", 604800],
    ["day", 86400],
    ["hour", 3600],
    ["minute", 60],
  ];
  for (const [unit, sec] of steps) if (Math.abs(diff) >= sec) return rtf.format(Math.round(diff / sec), unit);
  return rtf.format(Math.round(diff), "second");
}

export async function latestCommit(github: string | null | undefined, locale: Locale): Promise<Pulse | null> {
  const user = githubUser(github);
  if (!user) return null;
  try {
    const repos = await get<{ full_name: string; name: string }[]>(
      `/users/${encodeURIComponent(user)}/repos?sort=pushed&per_page=1&type=owner`,
    );
    const repo = repos[0];
    if (!repo) return null;
    const commits = await get<{ html_url: string; commit: { message: string; author?: { date?: string } } }[]>(
      `/repos/${repo.full_name}/commits?per_page=8`,
    );
    // "Merge pull request …" kabi texnik commitlar o'tkazib yuboriladi.
    const c = commits.find((x) => !/^Merge /.test(x.commit.message)) ?? commits[0];
    if (!c) return null;
    const message = c.commit.message.split("\n")[0].slice(0, 90);
    const date = c.commit.author?.date;
    return { repo: repo.name, message, url: c.html_url, ago: date ? ago(date, locale) : "" };
  } catch {
    return null;
  }
}
