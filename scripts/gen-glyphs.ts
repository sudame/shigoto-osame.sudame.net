// 字形を升目に塗った結果を src/glyph-cells.json に書く。mise run glyphs で回す
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const profile = mkdtempSync(join(tmpdir(), "glyph-cells-"));
try {
  const dom = execFileSync(
    "google-chrome",
    [
      "--headless=new",
      "--allow-file-access-from-files",
      `--user-data-dir=${profile}`,
      "--virtual-time-budget=10000",
      "--dump-dom",
      `file://${join(root, "scripts/glyph-cells.html")}`,
    ],
    { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] },
  );
  const m = dom.match(/<pre id="out">(.*?)<\/pre>/s);
  if (!m?.[1]) throw new Error("升目を読み取れなかった");
  const cells = JSON.parse(m[1].replaceAll("&quot;", '"'));
  writeFileSync(join(root, "src/glyph-cells.json"), `${JSON.stringify(cells, null, 2)}\n`);
} finally {
  rmSync(profile, { recursive: true, force: true });
}
