// cspell:ignore myclass
import { unindent } from "eslint-vitest-rule-tester";
import type { InvalidTestCase, ValidTestCase } from "eslint-vitest-rule-tester";

import { run } from "../test.ts";
import { filenameMatchDefaultExport, RULE_NAME } from "./rule.ts";

const messageId = "renameFile";

const valid: Array<ValidTestCase> = [
	// A default export inside an ambient module is not the file's export.
	{
		filename: "luau.d.ts",
		code: unindent`
			declare module "*.luau" {
				const content: string;
				export default content;
			}
		`,
	},
	{
		filename: "foo.d.ts",
		code: unindent`
			declare global {
				const content: string;
				export default content;
				export const other: string;
			}
		`,
	},
	{
		filename: "foo.ts",
		code: unindent`
			namespace Inner {
				export default class Bar {}
			}
		`,
	},
	{ filename: "my-class.ts", code: "export default class MyClass {}" },
	// Normalization drops `_`, `-` and `.` and ignores case.
	{ filename: "my_class.ts", code: "export default class MyClass {}" },
	{ filename: "myclass.ts", code: "export default class MyClass {}" },
	{ filename: "my.class.ts", code: "export default class MyClass {}" },
	{ filename: "My-Class.ts", code: "export default function my_class() {}" },
	// One more extension is removed for a second comparison.
	{ filename: "foo.spec.ts", code: "export default class Foo {}" },
	{ filename: "luau.d.ts", code: "declare const luau: string; export default luau;" },
	{ filename: "foo.ts", code: "export default function foo(): void;" },
	// A processor virtual file uses its virtual name.
	{ filename: "docs/README.md/foo.ts", code: "export default class Foo {}" },
	{ filename: "index.ts", code: "export default class Anything {}" },
	{ filename: "index.d.ts", code: "declare class Anything {} export default Anything;" },
	// A top-level named export cancels the check.
	{
		filename: "foo.ts",
		code: unindent`
			export const a = 1;
			export default class Bar {}
		`,
	},
	{
		filename: "foo.ts",
		code: unindent`
			export * from "./other";
			export default class Bar {}
		`,
	},
	{
		filename: "foo.ts",
		code: unindent`
			export { x } from "./other";
			export default class Bar {}
		`,
	},
	{ filename: "foo.ts", code: "export default class {}" },
	{ filename: "foo.ts", code: "export default function () {}" },
	// Only class, function and `const` definitions are counted.
	{
		filename: "foo.ts",
		code: unindent`
			let bar = 1;
			export default bar;
		`,
	},
	{ filename: "foo.ts", code: "import bar from './bar'; export default bar;" },
	{ filename: "foo.ts", code: "type Bar = string; export default Bar;" },
	{ filename: "foo.ts", code: "interface Bar {} export default Bar;" },
	{ filename: "foo.ts", code: "enum Bar { A } export default Bar;" },
	{ filename: "foo.ts", code: "export default 1 + 2;" },
	// An unresolved name has no definition.
	{ filename: "foo.ts", code: "export default bar;" },
	// More than one definition is not counted.
	{
		filename: "foo.ts",
		code: unindent`
			function bar(a: string): void;
			function bar(a: string) {}
			export default bar;
		`,
	},
];

const invalid: Array<InvalidTestCase> = [
	{
		filename: "foo.ts",
		code: "export default class Bar {}",
		errors: [{ column: 1, data: { exported: "Bar" }, line: 1, messageId }],
	},
	{
		filename: "foo.ts",
		code: unindent`
			export default class Bar {
				public readonly id = 1;
			}
		`,
		errors: [
			{
				column: 1,
				data: { exported: "Bar" },
				endColumn: 2,
				endLine: 3,
				line: 1,
				messageId,
			},
		],
	},
	{
		filename: "foo.ts",
		code: "export default function bar() {}",
		errors: [{ data: { exported: "bar" }, messageId }],
	},
	{
		filename: "foo.ts",
		code: unindent`
			const bar = 1;
			export default bar;
		`,
		errors: [{ column: 1, data: { exported: "bar" }, line: 2, messageId }],
	},
	{
		filename: "foo.ts",
		code: unindent`
			class Bar {}
			export default Bar;
		`,
		errors: [{ data: { exported: "Bar" }, messageId }],
	},
	{
		filename: "foo.ts",
		code: unindent`
			function bar() {}
			export default bar;
		`,
		errors: [{ data: { exported: "bar" }, messageId }],
	},
	{
		filename: "foo.d.ts",
		code: unindent`
			declare const bar: string;
			export default bar;
		`,
		errors: [{ data: { exported: "bar" }, messageId }],
	},
	// Ambient class and function declarations count as class and function.
	{
		filename: "foo.d.ts",
		code: "declare class Bar {} export default Bar;",
		errors: [{ data: { exported: "Bar" }, messageId }],
	},
	{
		filename: "foo.d.ts",
		code: "declare function bar(): void; export default bar;",
		errors: [{ data: { exported: "bar" }, messageId }],
	},
	{
		filename: "foo.ts",
		code: "export default function bar(): void;",
		errors: [{ data: { exported: "bar" }, messageId }],
	},
	{
		filename: "docs/README.md/0.ts",
		code: "export default class Foo {}",
		errors: [{ data: { exported: "Foo" }, messageId }],
	},
	{
		filename: "foo.ts",
		code: "export default abstract class Bar {}",
		errors: [{ data: { exported: "Bar" }, messageId }],
	},
	// A named export inside an ambient module does not cancel the check.
	{
		filename: "foo.ts",
		code: unindent`
			declare module "other" {
				export const a: number;
			}
			export default class Bar {}
		`,
		errors: [{ data: { exported: "Bar" }, line: 4, messageId }],
	},
	{
		filename: "my-class.spec.ts",
		code: "export default class Other {}",
		errors: [{ data: { exported: "Other" }, messageId }],
	},
	// Only one extension more is removed.
	{
		filename: "foo.a.b.ts",
		code: "export default class Foo {}",
		errors: [{ data: { exported: "Foo" }, messageId }],
	},
	{
		filename: "src/nested/foo.ts",
		code: "export default class Bar {}",
		errors: [{ data: { exported: "Bar" }, messageId }],
	},
];

run({
	name: RULE_NAME,
	invalid,
	// The shared defaults pin a `project` with fixed files; this rule depends
	// on arbitrary file names, so it needs a project-free parser.
	parserOptions: { ecmaVersion: "latest", sourceType: "module" },
	rule: filenameMatchDefaultExport,
	valid,
});
