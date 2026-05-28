import { $ } from "bun";
import { expect, test, describe, beforeAll, afterAll } from "bun:test";
import { writeFileSync, unlinkSync } from "node:fs";
import { decode } from "../src/pap";

const TEST_FILE = "cut/test_cut_file.txt";
const TEST_CONTENT = "a,b,c\nd,e,f\n";

describe("cut tool", () => {
  beforeAll(() => {
    writeFileSync(TEST_FILE, TEST_CONTENT);
  });

  afterAll(() => {
    try {
      unlinkSync(TEST_FILE);
    } catch (e) {}
  });

  test("should cut fields using delimiter", async () => {
    const { stdout } = await $`bun cut/cut.ts -d "," -f 2 ${TEST_FILE}`.quiet();
    const output = stdout.toString().trim().split("\n");
    expect(output[0]).toBe("b");
    expect(output[1]).toBe("e");
  });

  test("should upgrade to MarkZero with --ascii flag", async () => {
    const { stdout } = await $`bun cut/cut.ts -d "," -f 1 --ascii ${TEST_FILE}`.quiet();
    const output = stdout.toString();
    expect(output).toContain("┌───");
    expect(output).toContain("text");
    expect(output).toContain("a");
  });

  test("cut tool > help payload structure", async () => {
    const { stdout } = await $`bun cut/cut.ts -h`.quiet();
    const blocks = decode(stdout.toString().trim());
    expect(blocks.length).toBe(5);
    const helpMap = blocks[4];
    expect(helpMap.usage).toEqual(blocks[3]);
  });
});
