import { beforeAll, describe, expect, it } from "vitest";

import { ensureOxlintPluginBuilt, runOxlint, runOxlintFix } from "./oxlint-test.ts";

// Integration tests: the dual-runtime rules are run through the real oxlint
// binary loading the built `dist/oxlint.mjs` plugin, proving the
// `createOnce` bridge works end-to-end (diagnostics, `{{data}}` interpolation,
// options, and fixes). Rule *semantics* are covered exhaustively by the ESLint
// `RuleTester` specs; this suite verifies the oxlint runtime path per rule.

beforeAll(() => {
	ensureOxlintPluginBuilt();
}, 120_000);

// Every case starts at least one oxlint process (`runOxlintFix` starts two),
// and process start-up on the Windows CI runner is slow enough to blow the 5s
// default timeout. Keep cases on `runOxlint` unless they assert on the fix.
describe("oxlint integration", { timeout: 30_000 }, () => {
	it("arrow-return-style reports and fixes a collapsible block", () => {
		const { diagnostics, fixed } = runOxlintFix({
			code: "const foo = () => {\n\treturn 'foo';\n};\n",
			filename: "file.ts",
			rule: "arrow-return-style",
		});

		expect(diagnostics).toHaveLength(1);
		expect(diagnostics[0]?.code).toBe("flawless(arrow-return-style)");
		expect(fixed).toContain("const foo = () => 'foo';");
	});

	it("arrow-return-style consults the oxfmt worker under oxlint", () => {
		// 81 chars > maxLen 80 forces the synckit + oxfmt boundary consult
		// before the explicit conversion is reported.
		const { diagnostics, fixed } = runOxlintFix({
			code: "const exactly81chars = () => 'this string makes the line exactly eighty-one char'\n",
			filename: "file.ts",
			rule: "arrow-return-style",
		});

		expect(diagnostics).toHaveLength(1);
		expect(diagnostics[0]?.code).toBe("flawless(arrow-return-style)");
		expect(fixed).toContain("return 'this string makes the line exactly eighty-one char';");
	});

	it("jsx-shorthand-boolean reports and fixes", () => {
		const { diagnostics, fixed } = runOxlintFix({
			code: "export const A = () => <Foo disabled />;\n",
			filename: "file.tsx",
			rule: "jsx-shorthand-boolean",
		});

		expect(diagnostics).toHaveLength(1);
		expect(diagnostics[0]?.code).toBe("flawless(jsx-shorthand-boolean)");
		expect(diagnostics[0]?.message).toContain("'disabled'");
		expect(fixed).toContain("disabled={true}");
	});

	it("jsx-shorthand-boolean is silent when a value is present", () => {
		const { diagnostics } = runOxlint({
			code: "export const A = () => <Foo disabled={true} />;\n",
			filename: "file.tsx",
			rule: "jsx-shorthand-boolean",
		});

		expect(diagnostics).toHaveLength(0);
	});

	it("jsx-shorthand-fragment reports and fixes a named fragment", () => {
		const { diagnostics, fixed } = runOxlintFix({
			code: "export const F = () => <Fragment><Foo /></Fragment>;\n",
			filename: "file.tsx",
			rule: "jsx-shorthand-fragment",
		});

		expect(diagnostics).toHaveLength(1);
		expect(diagnostics[0]?.code).toBe("flawless(jsx-shorthand-fragment)");
		expect(fixed).toContain("<><Foo /></>");
	});

	it("react-namespace reports and fixes a runtime namespace access", () => {
		const { diagnostics, fixed } = runOxlintFix({
			code: 'import React from "react";\nReact.useEffect();\n',
			filename: "file.tsx",
			rule: "react-namespace",
		});

		expect(diagnostics).toHaveLength(1);
		expect(diagnostics[0]?.code).toBe("flawless(react-namespace)");
		expect(diagnostics[0]?.message).toContain("'useEffect'");
		expect(fixed).toContain('import React, { useEffect } from "react";');
		expect(fixed).toContain("\nuseEffect();");
	});

	it("react-namespace reports and fixes a bare named type import", () => {
		const { diagnostics, fixed } = runOxlintFix({
			code: 'import type { ReactNode } from "react";\nlet x: ReactNode;\n',
			filename: "file.tsx",
			rule: "react-namespace",
		});

		expect(diagnostics).toHaveLength(1);
		expect(diagnostics[0]?.code).toBe("flawless(react-namespace)");
		expect(fixed).toContain('import React from "react";');
		expect(fixed).toContain("let x: React.ReactNode;");
	});

	it("cognitive-complexity reports a function above the threshold", () => {
		const { diagnostics } = runOxlint({
			code: [
				"export const f = (a: number, b: number): number => {",
				"	if (a > 0) {",
				"		for (;;) {",
				"			if (b > 0 && a > b) {",
				"				return 1;",
				"			}",
				"		}",
				"	}",
				"	return 0;",
				"};",
				"export const g = (a: number): number => (a > 0 ? 1 : 0);",
				"",
			].join("\n"),
			filename: "file.ts",
			options: [{ threshold: 2 }],
			rule: "cognitive-complexity",
		});

		expect(diagnostics).toHaveLength(1);
		expect(diagnostics[0]?.code).toBe("flawless(cognitive-complexity)");
		expect(diagnostics[0]?.message).toContain("Cognitive Complexity of 7");
	});

	it("max-comment-length reports a long group and skips the header", () => {
		const { diagnostics } = runOxlint({
			code: [
				"#!/usr/bin/env node",
				"// header one two three four",
				"export const a = 1;",
				"// one two",
				"// three four",
				"/** jsdoc one two three four */",
				"",
			].join("\n"),
			filename: "file.ts",
			options: [{ maximumWords: 3 }],
			rule: "max-comment-length",
		});

		expect(diagnostics).toHaveLength(1);
		expect(diagnostics[0]?.code).toBe("flawless(max-comment-length)");
		expect(diagnostics[0]?.message).toContain("4 words");
	});

	it("max-lines-per-function reports a function over the limit", () => {
		const { diagnostics } = runOxlint({
			code: "export function foo() {\n\tconst a = 1;\n\treturn a;\n}\n",
			filename: "file.ts",
			options: [{ max: 2 }],
			rule: "max-lines-per-function",
		});

		expect(diagnostics).toHaveLength(1);
		expect(diagnostics[0]?.code).toBe("flawless(max-lines-per-function)");
		expect(diagnostics[0]?.message).toContain("Function 'foo' has too many lines (4)");
	});

	it("max-lines-per-function counts the whole node under countFrom: function", () => {
		// A three-line signature: body-only counts 3, the whole node counts 6.
		const code = "export function foo(\n\ta: number,\n\tb: number,\n) {\n\treturn a + b;\n}\n";
		const body = runOxlint({
			code,
			filename: "file.ts",
			options: [{ countFrom: "body", max: 4 }],
			rule: "max-lines-per-function",
		});
		const whole = runOxlint({
			code,
			filename: "file.ts",
			options: [{ countFrom: "function", max: 4 }],
			rule: "max-lines-per-function",
		});

		expect(body.diagnostics).toHaveLength(0);
		expect(whole.diagnostics).toHaveLength(1);
		expect(whole.diagnostics[0]?.message).toContain("too many lines (6)");
	});

	it("max-files-per-directory reports a directory over the limit", () => {
		const { diagnostics } = runOxlint({
			code: "",
			filename: "a.ts",
			options: [{ max: 1 }],
			rule: "max-files-per-directory",
			siblings: ["b.ts"],
		});

		expect(diagnostics).toHaveLength(1);
		expect(diagnostics[0]?.code).toBe("flawless(max-files-per-directory)");
		expect(diagnostics[0]?.message).toContain(
			"`.` holds 2 source files directly. Maximum allowed is 1.",
		);
	});

	it("prefer-parameter-destructuring reports body destructuring", () => {
		const { diagnostics } = runOxlint({
			code: "export function b(props: { id: number }) {\n\tconst { id } = props;\n\treturn id;\n}\n",
			filename: "file.ts",
			rule: "prefer-parameter-destructuring",
		});

		expect(diagnostics).toHaveLength(1);
		expect(diagnostics[0]?.code).toBe("flawless(prefer-parameter-destructuring)");
		expect(diagnostics[0]?.message).toContain("'props'");
	});

	it("prefer-destructuring-assignment reports member access on props", () => {
		const { diagnostics } = runOxlint({
			code: "export function C(props) {\n\treturn <div>{props.id}</div>;\n}\n",
			filename: "file.tsx",
			rule: "prefer-destructuring-assignment",
		});

		expect(diagnostics).toHaveLength(1);
		expect(diagnostics[0]?.code).toBe("flawless(prefer-destructuring-assignment)");
	});

	it("no-unnecessary-prop-alias reports an aliased prop", () => {
		const { diagnostics } = runOxlint({
			code: "export function C({ title: heading, icon: Icon }) {\n\treturn <Icon title={heading} />;\n}\n",
			filename: "file.tsx",
			rule: "no-unnecessary-prop-alias",
		});

		expect(diagnostics).toHaveLength(1);
		expect(diagnostics[0]?.code).toBe("flawless(no-unnecessary-prop-alias)");
		expect(diagnostics[0]?.message).toContain("'title'");
	});

	it("purity reports an impure call during render", () => {
		const { diagnostics } = runOxlint({
			code: "export function D() {\n\tconst v = os.time();\n\treturn <div>{v}</div>;\n}\n",
			filename: "file.tsx",
			rule: "purity",
		});

		expect(diagnostics).toHaveLength(1);
		expect(diagnostics[0]?.code).toBe("flawless(purity)");
		expect(diagnostics[0]?.message).toContain("'os.time'");
	});

	it("purity honours the `ignore` option", () => {
		const { diagnostics } = runOxlint({
			code: "export function D() {\n\tconst v = os.time();\n\treturn <div>{v}</div>;\n}\n",
			filename: "file.tsx",
			options: [{ ignore: ["os.time"] }],
			rule: "purity",
		});

		expect(diagnostics).toHaveLength(0);
	});

	it("no-export-default-arrow reports and fixes an anonymous default export", () => {
		const { diagnostics, fixed } = runOxlintFix({
			code: "export default () => 1;\n",
			filename: "file.ts",
			rule: "no-export-default-arrow",
		});

		expect(diagnostics).toHaveLength(1);
		expect(diagnostics[0]?.code).toBe("flawless(no-export-default-arrow)");
		// The name is derived from the filename, so `context.physicalFilename`
		// resolves under oxlint's runtime too.
		expect(fixed).toContain("const file = () => 1");
		expect(fixed).toContain("export default file");
	});

	it("filename-match-default-export reports a default export that differs from the file name", () => {
		const { diagnostics } = runOxlint({
			code: "export default class Bar {}\n",
			filename: "file.ts",
			rule: "filename-match-default-export",
		});

		expect(diagnostics).toHaveLength(1);
		expect(diagnostics[0]?.code).toBe("flawless(filename-match-default-export)");
		expect(diagnostics[0]?.message).toContain('"Bar"');
	});

	it("no-shared-mocks reports a shared mock but not a module mock factory's", () => {
		// Both halves lean on scope-manager references under oxlint's runtime:
		// `shared` is observed from a test, `plumbing` only from the factory.
		const { diagnostics } = runOxlint({
			code: 'const shared = jest.fn();\nconst plumbing = jest.fn();\njest.mock("./m", () => ({ run: plumbing }));\nit("t", () => { expect(shared).toHaveBeenCalled(); });\n',
			filename: "file.ts",
			rule: "no-shared-mocks",
		});

		expect(diagnostics).toHaveLength(1);
		expect(diagnostics[0]?.code).toBe("flawless(no-shared-mocks)");
		expect(diagnostics[0]?.message).toContain("'shared'");
	});

	// Covers `getCommentsInside`, `getDeclaredVariables`, and reference
	// resolution under oxlint: `error` is a stable `const`, `later` is read
	// before its declaration, and the comment must survive the fix.
	it("prefer-mock-throw fixes a stable thrown value and keeps comments", () => {
		const { diagnostics, fixed } = runOxlintFix({
			code: 'const error = new Error("boom");\nmock.mockImplementation(() => { /* why */ throw error; });\nmock.mockImplementation(() => { throw later; });\nconst later = new Error("later");\n',
			filename: "file.ts",
			rule: "prefer-mock-throw",
		});

		expect(diagnostics).toHaveLength(1);
		expect(diagnostics[0]?.code).toBe("flawless(prefer-mock-throw)");
		expect(diagnostics[0]?.message).toContain("`mockThrow`");
		expect(fixed).toContain("mock.mockThrow(/* why */ error);");
		expect(fixed).toContain("mock.mockImplementation(() => { throw later; });");
	});

	it("no-shared-test-state reports shared state but not a test-local binding", () => {
		// Leans on scope `through` references under oxlint's runtime: `shared`
		// passes through the test's scope, `local` resolves inside it.
		const { diagnostics } = runOxlint({
			code: 'let shared = 0;\nit("t", () => {\n\tlet local = 0;\n\tshared += 1;\n\t[1].forEach(() => { local += 1; });\n});\n',
			filename: "file.ts",
			rule: "no-shared-test-state",
		});

		expect(diagnostics).toHaveLength(1);
		expect(diagnostics[0]?.code).toBe("flawless(no-shared-test-state)");
		expect(diagnostics[0]?.message).toContain("'shared'");
	});

	it("no-unnecessary-use-memo reports an empty-deps useMemo", () => {
		const { diagnostics } = runOxlint({
			code: 'import { useMemo } from "react";\nexport function D() {\n\tconst m = useMemo(() => 1, []);\n\treturn <div>{m}</div>;\n}\n',
			filename: "file.tsx",
			rule: "no-unnecessary-use-memo",
		});

		expect(diagnostics).toHaveLength(1);
		expect(diagnostics[0]?.code).toBe("flawless(no-unnecessary-use-memo)");
	});

	it("no-unnecessary-use-callback reports an empty-deps useCallback", () => {
		const { diagnostics } = runOxlint({
			code: 'import { useCallback } from "react";\nexport function D() {\n\tconst cb = useCallback(() => 1, []);\n\treturn <div>{cb}</div>;\n}\n',
			filename: "file.tsx",
			rule: "no-unnecessary-use-callback",
		});

		expect(diagnostics).toHaveLength(1);
		expect(diagnostics[0]?.code).toBe("flawless(no-unnecessary-use-callback)");
	});

	it("padding-after-expect-assertions reports and fixes a missing blank line", () => {
		const { diagnostics, fixed } = runOxlintFix({
			code: "it('x', () => {\n\texpect.assertions(1);\n\texpect(1).toBe(1);\n});\n",
			filename: "file.ts",
			rule: "padding-after-expect-assertions",
		});

		expect(diagnostics).toHaveLength(1);
		expect(diagnostics[0]?.code).toBe("flawless(padding-after-expect-assertions)");
		expect(fixed).toContain("expect.assertions(1);\n\n\texpect(1).toBe(1);");
	});
	it("padding-after-expect-assertions honours settings.jest.globalPackage", () => {
		// The jest re-export is only recognized through the setting, so this
		// proves `context.settings` reaches the rule under oxlint's runtime.
		const code =
			"import { expect, it } from \"@rbxts/jest-globals\";\nit('x', () => {\n\texpect.assertions(1);\n\texpect(1).toBe(1);\n});\n";
		const withSetting = runOxlintFix({
			code,
			filename: "file.ts",
			rule: "padding-after-expect-assertions",
			settings: { jest: { globalPackage: "@rbxts/jest-globals" } },
		});
		const withoutSetting = runOxlint({
			code,
			filename: "file.ts",
			rule: "padding-after-expect-assertions",
		});

		expect(withSetting.diagnostics).toHaveLength(1);
		expect(withSetting.fixed).toContain("expect.assertions(1);\n\n\texpect(1).toBe(1);");
		expect(withoutSetting.diagnostics).toHaveLength(0);
	});

	it("no-floating-point-equality reports a direct comparison", () => {
		const { diagnostics } = runOxlint({
			code: "export const matches = actual === 0.3;\n",
			filename: "file.ts",
			rule: "no-floating-point-equality",
		});

		expect(diagnostics).toHaveLength(1);
		expect(diagnostics[0]?.code).toBe("flawless(no-floating-point-equality)");
	});

	it("no-floating-point-equality follows a const binding", () => {
		const { diagnostics } = runOxlint({
			code: "const expected = 0.1 + 0.2;\nexport const matches = actual === expected;\n",
			filename: "file.ts",
			rule: "no-floating-point-equality",
		});

		expect(diagnostics).toHaveLength(1);
	});

	it("no-floating-point-equality recognizes an imported assertion", () => {
		const { diagnostics } = runOxlint({
			code: 'import { expect } from "vitest";\nexpect(actual).not.toBe(0.3);\n',
			filename: "file.ts",
			rule: "no-floating-point-equality",
		});

		expect(diagnostics).toHaveLength(1);
	});

	it("prefer-vitest-local-context ignores an unannotated context parameter", () => {
		// Oxlint spells the missing annotation `null`; the helper's own
		// `context` must not be mistaken for a Vitest test context.
		const { diagnostics } = runOxlint({
			code: [
				'import { expect, it } from "vitest";',
				"function transformer(context) {",
				"\treturn context.factory;",
				"}",
				'it("transforms", () => {',
				"\texpect(transformer({ factory: 1 })).toBe(1);",
				"});",
				"",
			].join("\n"),
			filename: "file.test.ts",
			rule: "prefer-vitest-local-context",
		});

		expect(diagnostics).toHaveLength(1);
		expect(diagnostics[0]?.code).toBe("flawless(prefer-vitest-local-context)");
	});

	it("no-em-dash reports prose once per sentence and skips code", () => {
		const { diagnostics } = runOxlint({
			code: [
				"// One — two — three. Four — five.",
				"/** Block — comment. */",
				'export const s = "a — b";',

				// oxlint-disable-next-line no-template-curly-in-string -- Test input is a template literal.
				"export const t = `c — ${s} d — e`;",
				'export const el = <p title="f — g">h — i</p>;',
				"export const pattern = /j—k/u;",
				"",
			].join("\n"),
			filename: "file.tsx",
			rule: "no-em-dash",
		});

		// Two sentences in the line comment, then one each for the block
		// comment, string, both template quasis, JSX attribute, and JSX text.
		expect(diagnostics).toHaveLength(8);
		expect(diagnostics[0]?.code).toBe("flawless(no-em-dash)");
	});

	it("no-em-dash reads a CRLF template from source", () => {
		// The raw value normalizes CRLF; a span taken from its length would
		// end one character early per line break and miss the trailing dash.
		const { diagnostics } = runOxlint({
			code: "export const t = `first\r\nsecond\r\nthird —`;\r\n",
			filename: "file.ts",
			rule: "no-em-dash",
		});

		expect(diagnostics).toHaveLength(1);
		expect(diagnostics[0]?.code).toBe("flawless(no-em-dash)");
	});

	it("no-conditional-empty-object-spread reports a conditional empty-object spread", () => {
		const { diagnostics } = runOxlint({
			code: "const options = { ...(timeout !== undefined ? { timeout } : {}) };\n",
			filename: "file.ts",
			rule: "no-conditional-empty-object-spread",
		});

		expect(diagnostics).toHaveLength(1);
		expect(diagnostics[0]?.code).toBe("flawless(no-conditional-empty-object-spread)");
		expect(diagnostics[0]?.message).toContain("hides property omission");
	});

	it("no-conditional-empty-object-spread reports every form without type information", () => {
		const { diagnostics } = runOxlint({
			code: [
				"declare const enabled: boolean;",
				"declare const timeout: number;",
				"const o = {",
				"\t...(enabled ? {} : { timeout }),",
				"\t...(enabled && { timeout }),",
				"\t...(enabled ? { timeout } : undefined),",
				"\t...(enabled ? { timeout } : null),",
				"\t...(enabled ? { timeout } : { retries: 1 }),",
				"};",
				"",
			].join("\n"),
			filename: "file.ts",
			rule: "no-conditional-empty-object-spread",
		});

		expect(diagnostics).toHaveLength(4);
		expect(diagnostics.every(({ message }) => message.includes("separate statements"))).toBe(
			true,
		);
	});

	it("no-unsafe-dictionary-type reports an unsafe aliased dictionary value", () => {
		const { diagnostics } = runOxlint({
			code: "type Marker = { optional? };\ntype Safe = Record<string, Marker>;\ntype Dictionary<Value> = Record<string, Value>;\ntype Values = Dictionary<unknown>;\n",
			filename: "file.ts",
			rule: "no-unsafe-dictionary-type",
		});

		expect(diagnostics).toHaveLength(1);
		expect(diagnostics[0]?.code).toBe("flawless(no-unsafe-dictionary-type)");
		expect(diagnostics[0]?.message).toContain("unsafe unknown escape hatch");
	});

	// Alias lookup walks `node.parent` out to the program root, so this covers
	// the parent links and node ranges oxlint exposes to a JS plugin.
	it("no-object-parameters resolves an alias through its enclosing scope", () => {
		const { diagnostics } = runOxlint({
			code: "type Payload = { id: string };\nexport function outer(): void {\n\ttype Payload = object;\n\tconst inner = ({ id }: Payload): void => {};\n}\n",
			filename: "file.ts",
			rule: "no-object-parameters",
		});

		expect(diagnostics).toHaveLength(1);
		expect(diagnostics[0]?.code).toBe("flawless(no-object-parameters)");
		expect(diagnostics[0]?.message).toContain("Parameter `{ id }` accepts any object shape");
	});

	// An un-annotated parameter is `null` under oxlint, not `undefined`. A
	// crash here aborts the whole file, so the annotated parameter below it
	// must still report.
	it("no-object-parameters survives un-annotated parameters", () => {
		const { diagnostics } = runOxlint({
			code: "export function untyped(value, { id }, ...rest) {\n\treturn value;\n}\nexport function handle(payload: object): void {}\n",
			filename: "file.ts",
			rule: "no-object-parameters",
		});

		expect(diagnostics).toHaveLength(1);
		expect(diagnostics[0]?.code).toBe("flawless(no-object-parameters)");
		expect(diagnostics[0]?.message).toContain("Parameter `payload` accepts any object shape");
	});

	// Evidence tracking reads `context.sourceCode.getScope` and walks the
	// resolved variable's defs/references, so this covers the scope analysis
	// oxlint exposes to a JS plugin.
	it("no-known-value-widening follows a const binding into a widened annotation", () => {
		const { diagnostics } = runOxlint({
			code: 'const seed = { id: "1" };\nexport const widened: unknown = seed;\nexport const kept = seed;\n',
			filename: "file.ts",
			rule: "no-known-value-widening",
		});

		expect(diagnostics).toHaveLength(1);
		expect(diagnostics[0]?.code).toBe("flawless(no-known-value-widening)");
		expect(diagnostics[0]?.message).toContain(
			"The known initializer supplying binding `widened`",
		);
		expect(diagnostics[0]?.message).toContain("explicit unknown target type discards it");
	});

	// Both reflect rules resolve `Reflect` through the scope chain, so these
	// cover the scope analysis oxlint exposes and the shadowing exemption.
	it("no-reflect-get reports a two-argument read but not a shadowed Reflect", () => {
		const { diagnostics } = runOxlint({
			code: 'export const tag = Reflect.get(value, "tag");\nfunction local(Reflect) {\n\treturn Reflect.get(a, b);\n}\n',
			filename: "file.ts",
			rule: "no-reflect-get",
		});

		expect(diagnostics).toHaveLength(1);
		expect(diagnostics[0]?.code).toBe("flawless(no-reflect-get)");
		expect(diagnostics[0]?.message).toContain("typed property access");
	});

	it("no-reflect-set reports a literal key but not a computed one", () => {
		const { diagnostics } = runOxlint({
			code: 'Reflect.set(target, "_timing", true);\nReflect.set(target, key, value);\n',
			filename: "file.ts",
			rule: "no-reflect-set",
		});

		expect(diagnostics).toHaveLength(1);
		expect(diagnostics[0]?.code).toBe("flawless(no-reflect-set)");
		expect(diagnostics[0]?.message).toContain("plain assignment");
	});

	// The declared-name test compares specifier ranges to tell an aliased import
	// from a plain one, so this covers the node ranges oxlint reports.
	it("no-shape-in-symbol-names reports the alias of an import, not the imported name", () => {
		const { diagnostics } = runOxlint({
			code: 'import { Circle as Shape, Shape as Outline } from "three";\n\nexport const path = new Shape() ?? Outline;\n',
			filename: "file.ts",
			rule: "no-shape-in-symbol-names",
		});

		expect(diagnostics).toHaveLength(1);
		expect(diagnostics[0]?.code).toBe("flawless(no-shape-in-symbol-names)");
		expect(diagnostics[0]?.message).toContain("Rename `Shape`");
	});

	// The cause exemption reads `context.sourceCode.getDeclaredVariables` on
	// the implementation and the `isWrite()`/`init` flags of its references, so
	// this covers that scope API under oxlint. The default value must not count
	// as a reassignment; the `=` in `reset` must.
	it("no-unknown-parameters exempts only a recorded cause", () => {
		const { diagnostics } = runOxlint({
			code: 'export function wrap(cause: unknown): Error;\nexport function wrap(cause: unknown = undefined): Error {\n\treturn new Error("m", { cause });\n}\nexport function log(cause: unknown): void {\n\tconsole.log(cause);\n}\nexport function parse(value: unknown): void {}\nexport function reset(cause: unknown): Error {\n\tcause = 1;\n\treturn new Error("m", { cause });\n}\n',
			filename: "file.ts",
			rule: "no-unknown-parameters",
		});

		expect(diagnostics).toHaveLength(3);
		expect(diagnostics[0]?.code).toBe("flawless(no-unknown-parameters)");
		expect(diagnostics[0]?.message).toContain("The name alone exempts nothing");
		expect(diagnostics[1]?.message).toContain("Parameter `value` leaves input unparsed");
		expect(diagnostics[2]?.message).toContain("The name alone exempts nothing");
	});

	// Counting reads the module scope's `set` and each reference's
	// `isValueReference`/`init`/`isWrite()`, so this covers that scope API under
	// oxlint. The `typeof` query and the recursive call must not count. The
	// import matters: oxlint treats a file without ESM syntax as a script, which
	// the rule skips.
	it("no-trivial-functions counts only external calls", () => {
		const { diagnostics } = runOxlint({
			code: 'import { users } from "./users";\nconst forward = (value: number): number => forward(value);\ntype Forward = typeof forward;\nconst getName = (user: { name: string }) => user.name;\nfor (const user of users) {\n\tgetName(user); getName(user); getName(user); getName(user); getName(user);\n}\n',
			filename: "file.ts",
			rule: "no-trivial-functions",
		});

		expect(diagnostics).toHaveLength(1);
		expect(diagnostics[0]?.code).toBe("flawless(no-trivial-functions)");
		expect(diagnostics[0]?.message).toContain("'forward' has 0 external call(s)");
	});
});
