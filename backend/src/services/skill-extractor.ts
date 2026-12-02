import { inflateSync } from "node:zlib";

/**
 * Dependency-free PDF skill extraction. Reads text operators from simple text
 * PDFs only; encrypted, scanned or unsupported streams yield no skills.
 * No uploaded bytes are executed and no raw PDF text is logged.
 */

const SKILL_RULES: Array<[RegExp, string]> = [
  [/\btype\s*-?\s*script\b/i, "TypeScript"],
  [/\bjava\s*-?\s*script\b/i, "JavaScript"],
  [/\bnode(?:\.js)?\b/i, "Node.js"],
  [/\bbun(?:\.js)?\b/i, "Bun"],
  [/\breact(?:\.js)?\b/i, "React"],
  [/\bnext\.?js\b/i, "Next.js"],
  [/\bexpress(?:\.js)?\b/i, "Express"],
  [/\bnest\.?js\b/i, "NestJS"],
  [/\bvue(?:\.js)?\b/i, "Vue"],
  [/\bangular\b/i, "Angular"],
  [/\bsvelte\b/i, "Svelte"],
  [/\btailwind(?:\s*css)?\b/i, "Tailwind CSS"],
  [/\bcss\b/i, "CSS"],
  [/\bhtml\b/i, "HTML"],
  [/\bprisma\b/i, "Prisma"],
  [/\bpostgres(?:ql)?\b/i, "PostgreSQL"],
  [/\bmysql\b/i, "MySQL"],
  [/\bsqlite\b/i, "SQLite"],
  [/\bmongo\s*db\b/i, "MongoDB"],
  [/\bredis\b/i, "Redis"],
  [/\bgraphql\b/i, "GraphQL"],
  [/\brest(?:\s*api)?\b/i, "REST API"],
  [/\bdocker\b/i, "Docker"],
  [/\bkubernetes\b|\bk8s\b/i, "Kubernetes"],
  [/\baws\b/i, "AWS"],
  [/\bazure\b/i, "Azure"],
  [/\bgcp\b|google cloud/i, "GCP"],
  [/\bgit\b/i, "Git"],
  [/\bci\/?cd\b/i, "CI/CD"],
  [/\bjest\b/i, "Jest"],
  [/\bcypress\b/i, "Cypress"],
  [/\bpython\b/i, "Python"],
  [/\bjava\b(?!script)/i, "Java"],
  [/\bgo\b(?!ogle)/i, "Go"],
  [/\brust\b/i, "Rust"],
  [/\bphp\b/i, "PHP"],
  [/\blaravel\b/i, "Laravel"],
  [/\bdjango\b/i, "Django"],
  [/\bspring(?:\s*boot)?\b/i, "Spring"],
  [/\bfigma\b/i, "Figma"],
  [/\blinux\b/i, "Linux"],
  [/\bexcel\b/i, "Excel"],
];

/** Trim, sanitize and case-insensitively dedupe skills from AI or stored metadata. */
export function normalizeSkills(skills: unknown): string[] {
  if (!Array.isArray(skills)) return [];
  const seen = new Set<string>();
  const result: string[] = [];

  for (const value of skills) {
    if (typeof value !== "string") continue;
    const clean = value
      .replace(/[\u0000-\u001f\u007f<>]/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 80);
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    result.push(clean);
    if (result.length >= 50) break;
  }

  return result;
}

function decodePdfString(raw: string): string {
  return raw
    .slice(1, -1)
    .replace(/\\([nrtbf()\\])/g, (_match, code: string) => {
      const map: Record<string, string> = { n: "\n", r: "\r", t: "\t", b: " ", f: " ", "(": "(", ")": ")", "\\": "\\" };
      return map[code] ?? code;
    })
    .replace(/\\([0-7]{1,3})/g, (_match, octal: string) => String.fromCharCode(Number.parseInt(octal, 8)))
    .replace(/[\u0000-\u001f]/g, " ");
}

function pdfText(buffer: Buffer): string {
  const latin = buffer.toString("latin1");
  if (latin.includes("/Encrypt")) return "";

  const parts: string[] = [];
  const streamPattern = /stream\r?\n?([\s\S]*?)\r?\n?endstream/g;
  let match: RegExpExecArray | null;

  while ((match = streamPattern.exec(latin)) !== null) {
    const head = latin.slice(Math.max(0, match.index - 400), match.index);
    let bytes = Buffer.from(match[1] ?? "", "latin1");
    if (head.includes("/FlateDecode")) {
      try {
        bytes = inflateSync(bytes);
      } catch {
        continue;
      }
    }

    const text = bytes.toString("latin1");
    if (!text.includes("BT")) continue;

    for (const token of text.match(/\((?:\\.|[^\\()])*\)/g) ?? []) {
      parts.push(decodePdfString(token));
    }
  }

  return parts.join(" ");
}

/** Best-effort skill list from an uploaded PDF; never throws on bad input. */
export function extractSkillsFromPdf(buffer: Buffer): string[] {
  try {
    const text = pdfText(buffer);
    if (!text) return [];
    const found = SKILL_RULES.filter(([pattern]) => pattern.test(text)).map(([, canonical]) => canonical);
    return normalizeSkills(found);
  } catch {
    return [];
  }
}
