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

function sources(count: number): Array<string> {
	return Array.from({ length: count }, (_, index) => `f${index}.ts`);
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
const overWithSubdirectories = fixture("subdirectories-over", [
	...sources(8),
	"nested/n0.ts",
	"nested/n1.ts",
]);
const overWithExcludedFirst = fixture("excluded-first", [...sources(8), "a.d.ts", "a.spec.ts"]);
const generatedNearMiss = fixture("generated-near-miss", [...sources(7), "generatedFoo.ts"]);
const testNearMiss = fixture("test-near-miss", [...sources(7), "contest.ts"]);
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
const overInExcludedDirectories = [
	"test",
	"tests",
	"__tests__",
	"e2e",
	"generated",
	"pkg/__generated__",
	"tests/unit",
].map((directory) => fixture(directory, sources(8)));
const deep = fixture("src/deep", sources(3));

const valid: Array<ValidTestCase> = [
	{ filename: path.join(atLimit, "f0.ts"), code: "" },
	{ filename: path.join(withExclusions, "f0.ts"), code: "" },
	{ filename: path.join(withSubdirectories, "f0.ts"), code: "" },
	{ filename: path.join(overLimit, "f1.ts"), code: "" },
	{ filename: path.join(overWithExcludedFirst, "a.spec.ts"), code: "" },
	...overInExcludedDirectories.map((directory) => {
		return { code: "", filename: path.join(directory, "f0.ts") };
	}),
	{ filename: path.join(overWithExcludedFirst, "a.d.ts"), code: "" },
	{ filename: path.join(deep, "f0.ts"), code: "", options: [{ max: 3 }] },
];

const invalid: Array<InvalidTestCase> = [
	{
		filename: path.join(overLimit, "f0.ts"),
		code: "",
		errors: [
			{
				column: 1,
				data: { count: 8, directory: "over-limit", max: 7 },
				endColumn: 1,
				endLine: 1,
				line: 1,
				messageId,
			},
		],
	},
	{
		filename: path.join(mixedExtensions, "a.ts"),
		code: "",
		errors: [
			{
				column: 1,
				data: { count: 8, directory: "extensions", max: 7 },
				endColumn: 1,
				endLine: 1,
				line: 1,
				messageId,
			},
		],
	},
	{
		filename: path.join(deep, "f0.ts"),
		code: "",
		options: [{ max: 2 }],
		errors: [
			{
				column: 1,
				data: { count: 3, directory: "src/deep", max: 2 },
				endColumn: 1,
				endLine: 1,
				line: 1,
				messageId,
			},
		],
	},
	{
		filename: path.join(overWithSubdirectories, "f0.ts"),
		code: "",
		errors: [
			{
				column: 1,
				data: { count: 8, directory: "subdirectories-over", max: 7 },
				endColumn: 1,
				endLine: 1,
				line: 1,
				messageId,
			},
		],
	},
	{
		filename: path.join(overWithExcludedFirst, "f0.ts"),
		code: "",
		errors: [
			{
				column: 1,
				data: { count: 8, directory: "excluded-first", max: 7 },
				endColumn: 1,
				endLine: 1,
				line: 1,
				messageId,
			},
		],
	},
	{
		filename: path.join(generatedNearMiss, "f0.ts"),
		code: "",
		errors: [
			{
				column: 1,
				data: { count: 8, directory: "generated-near-miss", max: 7 },
				endColumn: 1,
				endLine: 1,
				line: 1,
				messageId,
			},
		],
	},
	{
		filename: path.join(testNearMiss, "contest.ts"),
		code: "",
		errors: [
			{
				column: 1,
				data: { count: 8, directory: "test-near-miss", max: 7 },
				endColumn: 1,
				endLine: 1,
				line: 1,
				messageId,
			},
		],
	},
];

run({
	name: RULE_NAME,
	invalid,
	parserOptions: { ecmaVersion: "latest", sourceType: "module", tsconfigRootDir: root },
	rule: maxFilesPerDirectory,
	valid,
});
