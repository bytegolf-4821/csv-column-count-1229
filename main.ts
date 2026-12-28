import { readFileSync, writeFileSync, readdirSync, mkdirSync } from "node:fs";
import { join } from "node:path";

// For each LF-terminated line, write its CSV field count: one plus the
// commas outside double-quoted sections. A double-quote toggles the
// quoted flag, except a doubled double-quote inside quotes is one
// literal quote and leaves the flag on. The flag resets every line.
// An empty line has one field. Scanning raw bytes is safe: comma,
// double-quote and LF are ASCII and never occur inside a UTF-8
// multi-byte sequence.

function countFields(data) {
  // Accumulate answers in chunks so a 500,000-line file does not build
  // one array entry (and one rope node) per line.
  const chunks = [];
  let out = "";
  let fields = 1;
  let inQuotes = false;
  let lineHasBytes = false;
  for (let i = 0; i < data.length; i++) {
    const b = data[i];
    if (b === 0x0a) {
      out += fields + "\n";
      if (out.length >= 65536) {
        chunks.push(out);
        out = "";
      }
      fields = 1;
      inQuotes = false;
      lineHasBytes = false;
    } else if (b === 0x22) {
      lineHasBytes = true;
      if (inQuotes && data[i + 1] === 0x22) {
        i++; // doubled quote inside quotes: literal, flag stays on
      } else {
        inQuotes = !inQuotes;
      }
    } else {
      lineHasBytes = true;
      if (b === 0x2c && !inQuotes) fields++;
    }
  }
  // Spec files end with a trailing LF; if a final line lacks one,
  // still answer for it. An empty file has no lines.
  if (lineHasBytes) out += fields + "\n";
  chunks.push(out);
  return chunks.join("");
}

const arg = process.argv[2];
if (arg) {
  process.stdout.write(countFields(readFileSync(arg)));
} else {
  const inDir = process.env.MAKEFUN_INPUT_DIR || "/input";
  const outDir = process.env.MAKEFUN_OUTPUT_DIR || "/output";
  const name = readdirSync(inDir)[0];
  const result = countFields(readFileSync(join(inDir, name)));
  mkdirSync(outDir, { recursive: true });
  const outName = name.endsWith(".in") ? name.slice(0, -3) + ".out" : name + ".out";
  writeFileSync(join(outDir, outName), result);
}
