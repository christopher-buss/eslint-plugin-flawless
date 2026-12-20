import type { InvalidTestCase, ValidTestCase } from "eslint-vitest-rule-tester";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll } from "vitest";

import { run } from "../test.ts";
import { maxFilesPerDirectory, RULE_NAME } from "./rule.ts";

const messageId = "tooManyFiles";

const root = mkdtempSync(path.join(tmpdir(), "flawless-max-files-"));

afterAll(() => {
	rmSync(root, { force: true, recursive: true });
});

function fixture(directory: string, files: ReadonlyArray<string>): string {
	const absolute = path.join(root, directory);
	for (const name of files) {
		const filePath = path.join(absolute, name);
		mkdirSync(path.dirname(filePath), { recursive: true });
		writeFileSync(filePath, "");
	}

	return absolute;
}

function sources(count: number, extension = "ts"): Array<string> {
	return Array.from({ length: count }, (_, index) => `f${index}.${extension}`);
}

const atLimit = fixture("at-limit", sources(7));
const overLimit = fixture("over-limit", sources(8));
const withExclusions = fixture("exclusions", [
	...sources(7),
	"a.spec.ts",
	"a.spec-d.ts",
	"a.test.ts",
	"a.test-d.ts",
	"a.e2e.ts",
	"a.test-utils.ts",
	"a.fixture.ts",
	"a.d.ts",
	"a.d.mts",
	"a.d.cts",
	"a.generated.ts",
	"generated.ts",
	"a-generated.ts",
	"readme.md",
	"data.json",
]);
const withSubdirectories = fixture("subdirectories", [
	...sources(7),
	"nested/n0.ts",
	"nested/n1.ts",
]);
const mixedExtensions = fixture("extensions", [
	"a.ts",
	"b.tsx",
	"c.mts",
	"d.cts",
	"e.js",
	"f.jsx",
	"g.mjs",
	"h.cjs",
]);
const overInTestDirectory = fixture("tests", sources(8));
const overInGeneratedDirectory = fixture("pkg/__generated__", sources(8));
const deep = fixture("src/deep", sources(3));

function file(directory: string, name: string): string {
	return path.join(directory, name);
}

const valid: Array<ValidTestCase> = [
	{ filename: file(atLimit, "f0.ts"), code: "" },
	{ filename: file(withExclusions, "f0.ts"), code: "" },
	{ filename: file(withSubdirectories, "f0.ts"), code: "" },
	{ filename: file(overLimit, "f1.ts"), code: "" },
	{ filename: file(withExclusions, "a.spec.ts"), code: "" },
	{ filename: file(overInTestDirectory, "f0.ts"), code: "" },
	{ filename: file(overInGeneratedDirectory, "f0.ts"), code: "" },
	{ filename: file(withExclusions, "a.d.ts"), code: "" },
	{ filename: file(deep, "f0.ts"), code: "", options: [{ max: 3 }] },
];

const invalid: Array<InvalidTestCase> = [
	{
		filename: file(overLimit, "f0.ts"),
		code: "",
		errors: [
			{
				column: 1,
				data: { count: 8, directory: "over-limit", max: 7 },
				line: 1,
				messageId,
			},
		],
	},
	{
		filename: file(mixedExtensions, "a.ts"),
		code: "",
		errors: [{ data: { count: 8, directory: "extensions", max: 7 }, messageId }],
	},
	{
		filename: file(deep, "f0.ts"),
		code: "",
		options: [{ max: 2 }],
		errors: [{ data: { count: 3, directory: "src/deep", max: 2 }, messageId }],
	},
];

run({
	name: RULE_NAME,
	invalid,
	parserOptions: { ecmaVersion: "latest", sourceType: "module", tsconfigRootDir: root },
	rule: maxFilesPerDirectory,
	valid,
});
