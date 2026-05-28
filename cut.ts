import { createReadStream, readFileSync, existsSync } from "node:fs";
import { createInterface } from "node:readline";
import { encode as encodeMacro } from "../src/pap.ts" with { type: 'macro' };
import { mergeHelp } from "../src/help.ts" with { type: 'macro' };
import { encode } from "../src/pap.ts";

const papHelp = encodeMacro(mergeHelp({
  usage: "cut [options] [file...]",
  command_desc: "Remove sections from each line",
  flag: ["-d", "-f", "--ascii"],
  desc: [
    "Use DELIM instead of TAB for field delimiter",
    "Select only these fields (1-based index)",
    "Display formatted output"
  ]
}));

export function help(decoder?: (pap: string) => void) {
  if (decoder) decoder(papHelp);
  else process.stdout.write(papHelp + '\n');
}

export async function run(args: string[], decoder?: (pap: string) => void) {
  const isHumanHelp = args.includes('--h') || args.includes('--ha') || args.includes('--ah') || args.includes('-hasci') || args.includes('-hascii') || args.includes('--hasci') || args.includes('--hascii');

  if (args.includes('--help') || args.includes('-h') || isHumanHelp) {
    if (isHumanHelp && !decoder) {
      const { mark0ToAscii } = await import('../.internal/pakakas-konsep/markzero-ascii.ts');
      help(mark0ToAscii);
    } else {
      help(decoder);
    }
    return;
  }

  let delimiter = "\t";
  let fields: number[] = [];
  const flags = {
    ascii: args.includes('--ascii') || args.includes('--a') || isHumanHelp,
  };

  for (let i = 0; i < args.length; i++) {
    if (args[i] === "-d" && i + 1 < args.length) {
      delimiter = args[++i];
    } else if (args[i] === "-f" && i + 1 < args.length) {
      const fArg = args[++i];
      fields = fArg.split(",").map(f => parseInt(f) - 1);
    }
  }

  const files = args.filter((arg, i) => {
    if (arg === "-d" || arg === "-f" || arg === "--ascii" || arg === "--a") return false;
    if (i > 0 && (args[i-1] === "-d" || args[i-1] === "-f")) return false;
    if (arg.startsWith("-") && arg !== "-") return false;
    return true;
  });

  const allResults: any[] = [];
  const useStdout = !flags.ascii && !decoder;

  for (const path of (files.length > 0 ? files : ["-"])) {
    try {
      const input = (path === "-") ? Bun.stdin.stream() : createReadStream(path);
      const rl = createInterface({
        input: input as any,
        crlfDelay: Infinity
      });

      for await (const line of rl) {
        if (line === "") continue;
        const parts = line.split(delimiter);
        const selected = fields.length > 0 
          ? fields.map(f => parts[f] || "").join(delimiter)
          : line;

        if (useStdout) {
          process.stdout.write(selected + "\n");
        } else {
          allResults.push({
            ...(files.length > 1 ? { file: path } : {}),
            text: selected
          });
        }
      }
    } catch (e) {
      console.error(`cut: ${path}: ${(e as Error).message}`);
    }
  }

  if (allResults.length > 0) {
    const papData = encode([allResults]);
    if (flags.ascii && decoder) {
      decoder(papData);
    } else if (flags.ascii) {
      console.table(allResults);
    } else {
      process.stdout.write(papData + '\n');
    }
  }
}

if (import.meta.main) {
  run(process.argv.slice(2));
}
