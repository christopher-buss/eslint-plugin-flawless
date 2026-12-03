import tsParser from "@typescript-eslint/parser";
import { TSESLint } from "@typescript-eslint/utils";

import { unindent } from "eslint-vitest-rule-tester";
import type { InvalidTestCase, ValidTestCase } from "eslint-vitest-rule-tester";
import path from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";

import { run } from "../test.ts";
import { noConditionalEmptyObjectSpread, RULE_NAME } from "./rule.ts";

const DECLARATIONS = unindent`
	interface Opt { timeout?: number }
	interface OptU { timeout?: number | undefined }
	interface Req { timeout: number | undefined }
	interface ReqN { timeout: number }
	interface Other { retries?: number; timeout?: number | undefined }
	declare const timeout: number | undefined;
	declare const enabled: boolean;
	declare const first: boolean;
	declare const second: boolean;
	declare const base: { retries: number };
	type U = { kind: "a"; timeout?: number | undefined } | { kind: "b"; timeout?: number };
	declare const defaults: Opt;
	declare function takeOpt(o: Opt): void;
	declare function takeOptU(o: OptU): void;
	export {};
`;

const noExactDirectory = path.resolve(
	__dirname,
	"../../../fixtures/no-conditional-empty-object-spread/no-exact",
);

function addDeclarations(code: string): string {
	return `${DECLARATIONS}\n${code}`;
}

function withDeclarations<T extends { code: string }>(testCase: T): T {
	return { ...testCase, code: addDeclarations(testCase.code) };
}

function inNoExact<T extends { code: string }>(testCase: T): T {
	return { ...testCase, filename: path.join(noExactDirectory, "case.ts") };
}

const SPREAD = "...(timeout === undefined ? {} : { timeout })";
const SUGGESTED = "timeout";

interface SuggestionCase {
	/** The key in the messages. Defaults to `timeout`. */
	key?: string;
	code: string;
	output: string;
}

// Every suggestion case: the spread form and the text the suggestion gives.
const suggestionCases: Array<SuggestionCase> = [
	{ code: `const o: OptU = { ${SPREAD} };`, output: `const o: OptU = { ${SUGGESTED} };` },
	{ code: `takeOptU({ ${SPREAD} });`, output: `takeOptU({ ${SUGGESTED} });` },
	{
		code: `const o: Partial<Req> = { ${SPREAD} };`,
		output: `const o: Partial<Req> = { ${SUGGESTED} };`,
	},
	{
		code: `const o: { timeout?: any } = { ${SPREAD} };`,
		output: `const o: { timeout?: any } = { ${SUGGESTED} };`,
	},
	{
		code: "const o: { timeout?: undefined } = { ...(enabled ? { timeout: undefined } : {}) };",
		output: "const o: { timeout?: undefined } = { timeout: enabled ? undefined : undefined };",
	},
	{
		code: `const o: Opt | Other = { ${SPREAD} };`,
		output: `const o: Opt | Other = { ${SUGGESTED} };`,
	},
	{ code: `const o: object = { ${SPREAD} };`, output: `const o: object = { ${SUGGESTED} };` },
	{ code: `const o: unknown = { ${SPREAD} };`, output: `const o: unknown = { ${SUGGESTED} };` },
	{
		code: `const o: Record<string, unknown> = { ${SPREAD} };`,
		output: `const o: Record<string, unknown> = { ${SUGGESTED} };`,
	},
	{
		code: "const o: OptU = { ...(enabled && { timeout }) };",
		output: "const o: OptU = { timeout: enabled ? timeout : undefined };",
	},
	{
		code: "const o: Req = { ...base, ...(timeout !== undefined ? { timeout } : {}) };",
		output: "const o: Req = { ...base, timeout };",
	},
	{
		key: '"timeout"',
		code: 'const o: OptU = { ...(enabled ? { "timeout": 1 } : null) };',
		output: 'const o: OptU = { "timeout": enabled ? 1 : undefined };',
	},
	{
		code: "const o: OptU = { ...(enabled ? { timeout: 1 } : undefined) };",
		output: "const o: OptU = { timeout: enabled ? 1 : undefined };",
	},
	{
		code: `const o: OptU | undefined = { ${SPREAD} };`,
		output: `const o: OptU | undefined = { ${SUGGESTED} };`,
	},
	{
		code: "const o: OptU = { ...(enabled ? { timeout: (takeOpt(defaults), 1) } : {}) };",
		output: "const o: OptU = { timeout: enabled ? (takeOpt(defaults), 1) : undefined };",
	},
	{
		code: "const o: OptU = { ...((enabled ? timeout : 0) ? { timeout: 1 } : {}) };",
		output: "const o: OptU = { timeout: (enabled ? timeout : 0) ? 1 : undefined };",
	},
	{
		code: `const o: U = { kind: "a", ${SPREAD} };`,
		output: `const o: U = { kind: "a", ${SUGGESTED} };`,
	},
	{
		code: "const o: OptU = { ...(timeout !== undefined && { timeout }) };",
		output: "const o: OptU = { timeout };",
	},
	{
		code: "const o: OptU = { ...(undefined !== timeout ? { timeout: timeout } : {}) };",
		output: "const o: OptU = { timeout: timeout };",
	},
	{
		code: "const o: OptU = { ...(timeout == null ? {} : { timeout }) };",
		output: "const o: OptU = { timeout: timeout == null ? undefined : timeout };",
	},
	{
		code: "const o: OptU = { ...(timeout === undefined ? { timeout } : {}) };",
		output: "const o: OptU = { timeout: timeout === undefined ? timeout : undefined };",
	},
	{
		code: "const o: Other = { retries: 1, ...(enabled ? { timeout } : {}) };",
		output: "const o: Other = { retries: 1, timeout: enabled ? timeout : undefined };",
	},
	{
		code: "let x = false; const o: OptU = { ...((x = enabled) ? { timeout } : {}) };",
		output: "let x = false; const o: OptU = { timeout: (x = enabled) ? timeout : undefined };",
	},
	{
		code: "const o: OptU = { ...((takeOpt(defaults), first) ? { timeout } : {}) };",
		output: "const o: OptU = { timeout: (takeOpt(defaults), first) ? timeout : undefined };",
	},
];

// With exactOptionalPropertyTypes off, these report too.
const noExactSuggestionCases: Array<SuggestionCase> = [
	{ code: `const o: Opt = { ${SPREAD} };`, output: `const o: Opt = { ${SUGGESTED} };` },
	{
		code: `const o = { ${SPREAD} } satisfies Opt;`,
		output: `const o = { ${SUGGESTED} } satisfies Opt;`,
	},
	{ code: `takeOpt({ ${SPREAD} });`, output: `takeOpt({ ${SUGGESTED} });` },
	{ code: `const o = { ${SPREAD} };`, output: `const o = { ${SUGGESTED} };` },
	{
		key: "enabled",
		code: "const o = { ...((enabled ? { enabled } : {})) };",
		output: "const o = { enabled: enabled ? enabled : undefined };",
	},
];

/**
 * A report with one suggestion and no autofix. The tester matches suggestions
 * by message only, so this applies the suggestion's fix and compares the text.
 *
 * @param testCase - The code, and the text the suggestion should produce.
 * @returns The invalid test case.
 */
function toInvalid({
	key = "timeout",
	code,
	output,
}: SuggestionCase): Exclude<InvalidTestCase, string> {
	const fullCode = addDeclarations(code);
	return {
		code: fullCode,
		errors(messages): void {
			expect(messages).toHaveLength(1);
			const [message] = messages;
			expect(message?.messageId).toBe("avoidWithProperty");
			expect(message?.message).toContain(`\`${key}: cond ? value : undefined\``);
			expect(message?.fix).toBeUndefined();
			expect(message?.suggestions).toHaveLength(1);
			const [entry] = message?.suggestions ?? [];
			expect(entry?.messageId).toBe("useDirectProperty");
			expect(entry?.desc).toContain(`\`${key}\``);
			const range = entry?.fix.range ?? [0, 0];
			const fixed =
				fullCode.slice(0, range[0]) + (entry?.fix.text ?? "") + fullCode.slice(range[1]);
			expect(fixed).toBe(addDeclarations(output));
		},
		output: null,
	};
}

const valid: Array<ValidTestCase> = [
	"const o = { timeout };",
	"const o = { ...defaults };",
	"const o: Opt = { ...(enabled ? { timeout: 1 } : { timeout: 2 }) };",
	"const o = { ...(enabled ? [] : []) };",
	"const values = [...(enabled ? [] : [])];",
	`const o: Opt = { ${SPREAD} };`,
	`const o = { ${SPREAD} } satisfies Opt;`,
	`takeOpt({ ${SPREAD} });`,
	`const o: Partial<ReqN> = { ${SPREAD} };`,
	`const o: Pick<Opt, "timeout"> = { ${SPREAD} };`,
	`const o: { inner: Opt } = { inner: { ${SPREAD} } };`,
	`function make(): Opt { return { ${SPREAD} }; }`,
	"const o: Opt = { ...(enabled && { timeout: 1 }) };",
	`const o: { [k: string]: number } = { ${SPREAD} };`,
	`const o: Opt | undefined = { ${SPREAD} };`,
	`const o: Opt | null = { ${SPREAD} };`,
	`declare function takeMaybe(o?: Opt): void; takeMaybe({ ${SPREAD} });`,
	`const o: Req = { timeout: 1, ${SPREAD} };`,
	`const o: Req = { ${SPREAD}, timeout: 1 };`,
	`const o: U = { kind: "b", ${SPREAD} };`,
	`type V = { a: 1; timeout?: number | undefined } | { b: 1; timeout?: number }; declare const k: { b: 1 }; const o: V = { ...k, ${SPREAD} };`,
	'const o: OptU = { ["timeout"]: 1, ...(enabled ? { timeout } : {}) };',
	// `||`, `??`, and a non-empty identifier or literal branch.
	"const o: OptU = { ...(enabled || { timeout }) };",
	"declare const t: OptU | undefined; const o: OptU = { ...(t ?? { timeout }) };",
	"const o: OptU = { ...(enabled ? { timeout: 1 } : defaults) };",
	"const o: OptU = { ...(enabled ? { timeout: 1 } : 0) };",
	"declare const list: Array<number>; const values = [...(enabled && list)];",
	// No contextual type under exactOptionalPropertyTypes.
	`const o = { ${SPREAD} };`,
	// Known gap: a generic call gives the inferred type, not the constraint.
	`declare function g<T extends OptU>(o: T): T; g({ ${SPREAD} });`,
].map((code) => withDeclarations({ code }));

function noSuggestion(code: string): Exclude<InvalidTestCase, string> {
	return {
		code: addDeclarations(code),
		errors(messages): void {
			expect(messages).toHaveLength(1);
			expect(messages[0]?.messageId).toBe("avoid");
			expect(messages[0]?.suggestions).toBeUndefined();
		},
		output: null,
	};
}

const invalid: Array<InvalidTestCase> = [
	...suggestionCases.map(toInvalid),
	// More than one key, a computed key, or a non-literal branch: no suggestion.
	...[
		"const o: OptU = { ...(enabled ? { timeout, retries: 1 } : {}) };",
		'const o: OptU = { ...(enabled ? { ["timeout"]: 1 } : {}) };',
		"const o: OptU = { ...(enabled ? defaults : {}) };",
		"const o: OptU = { ...(enabled ? {} : {}) };",
		"const o = { ...(enabled && defaults) };",
		// A method, a getter, a numeric key, or `__proto__`.
		"const o: OptU = { ...(enabled ? { timeout() { return 1; } } : {}) };",
		"const o: OptU = { ...(enabled ? { get timeout() { return 1; } } : {}) };",
		"const o: Record<number, unknown> = { ...(enabled ? { 1: timeout } : {}) };",
		"const o: Record<string, unknown> = { ...(enabled ? { __proto__: null } : {}) };",
	].map(noSuggestion),
];

run({
	name: RULE_NAME,
	invalid,
	rule: noConditionalEmptyObjectSpread,
	valid,
});

run({
	name: `${RULE_NAME}/no-exact`,
	invalid: [
		...noExactSuggestionCases.map(toInvalid),
		{
			code: addDeclarations(unindent`
				const o = {
					...(first ? { first } : {}),
					...(second ? {} : { second }),
				};
			`),
			errors(messages): void {
				expect(messages.map((message) => message.messageId)).toStrictEqual([
					"avoidWithProperty",
					"avoidWithProperty",
				]);
				expect(messages[0]?.message).toContain("`first: cond ? value : undefined`");
				expect(messages[1]?.message).toContain("`second: cond ? value : undefined`");
			},
			output: null,
		} satisfies Exclude<InvalidTestCase, string>,
	].map(inNoExact),
	parserOptions: {
		ecmaVersion: "latest",
		project: path.join(noExactDirectory, "tsconfig.json"),
		sourceType: "module",
		tsconfigRootDir: noExactDirectory,
	},
	rule: noConditionalEmptyObjectSpread,
	valid: [],
});

const noStrictDirectory = path.resolve(
	__dirname,
	"../../../fixtures/no-conditional-empty-object-spread/no-strict",
);

// With strictNullChecks off, a required `number` property accepts `undefined`.
run({
	name: `${RULE_NAME}/no-strict`,
	invalid: [
		{
			filename: path.join(noStrictDirectory, "case.ts"),
			code: addDeclarations("const o: ReqN = { ...(enabled ? { timeout: 1 } : {}) };"),
			output: null,
			errors: [{ messageId: "avoidWithProperty" }],
		},
	],
	parserOptions: {
		ecmaVersion: "latest",
		project: path.join(noStrictDirectory, "tsconfig.json"),
		sourceType: "module",
		tsconfigRootDir: noStrictDirectory,
	},
	rule: noConditionalEmptyObjectSpread,
	valid: [],
});

function typeErrors(code: string, exactOptionalPropertyTypes: boolean): Array<string> {
	const fileName = path.resolve(__dirname, "suggestion-check.ts");
	const options: ts.CompilerOptions = {
		exactOptionalPropertyTypes,
		noEmit: true,
		skipLibCheck: true,
		strict: true,
		target: ts.ScriptTarget.ES2022,
	};
	const host = ts.createCompilerHost(options);
	const { getSourceFile } = host;
	host.getSourceFile = (name, version, ...rest) => {
		if (path.resolve(name) === fileName) {
			return ts.createSourceFile(name, `${DECLARATIONS}\n${code}`, version);
		}

		return getSourceFile(name, version, ...rest);
	};

	const program = ts.createProgram([fileName], options, host);
	return ts
		.getPreEmitDiagnostics(program, program.getSourceFile(fileName))
		.map((diagnostic) => ts.flattenDiagnosticMessageText(diagnostic.messageText, "\n"));
}

describe("suggestion outputs type-check", () => {
	it.each(suggestionCases)("exact on: $output", ({ output }) => {
		expect(typeErrors(output, true)).toStrictEqual([]);
	});

	it.each(noExactSuggestionCases)("exact off: $output", ({ output }) => {
		expect(typeErrors(output, false)).toStrictEqual([]);
	});

	it("rejects a direct property into Opt under exactOptionalPropertyTypes", () => {
		expect.assertions(1);

		expect(typeErrors(`const o: Opt = { ${SUGGESTED} };`, true)).not.toStrictEqual([]);
	});
});

describe("without type information", () => {
	it("throws the typed-rule error", () => {
		expect.assertions(1);

		const linter = new TSESLint.Linter({ configType: "flat" });
		const config: TSESLint.FlatConfig.Config = {
			files: ["**/*.ts"],
			languageOptions: { parser: tsParser },
			plugins: { flawless: { rules: { [RULE_NAME]: noConditionalEmptyObjectSpread } } },
			rules: { [`flawless/${RULE_NAME}`]: "error" },
		};

		expect(() => {
			return linter.verify("const o = { ...(a ? { b } : {}) };", config, "file.ts");
		}).toThrow(/requires type information/);
	});
});
