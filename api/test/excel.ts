/**
 * excel.ts
 * Test helper: rewrites a generated .xlsx so its zip entries are in the same
 * order Excel uses (workbook before worksheets), which the streaming reader needs.
 */

import JSZip from "jszip";

function zipRank(name: string): number {
  if (name === "[Content_Types].xml") return 0;
  if (name.startsWith("_rels/")) return 1;
  if (name.startsWith("docProps/")) return 2;
  if (name === "xl/workbook.xml") return 3;
  if (name.startsWith("xl/_rels/")) return 4;
  if (name.startsWith("xl/worksheets/")) return 6;
  return 5;
}

export async function inExcelOrder(file: Buffer): Promise<Buffer> {
  const src = await JSZip.loadAsync(file);
  const out = new JSZip();
  const names = Object.keys(src.files).filter((n) => !src.files[n].dir);
  for (const name of names.sort((a, b) => zipRank(a) - zipRank(b))) {
    out.file(name, await src.files[name].async("uint8array"));
  }
  return out.generateAsync({ type: "nodebuffer" });
}
