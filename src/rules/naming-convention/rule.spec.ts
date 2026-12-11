// cspell:ignore isfoo, goodfun, VanFooBar, typeparam, myfoo, syncbar
// cspell:ignore CFrame, Cframe, cframe, CFRAME, UDim, RGBA, Rgba
// cspell:ignore targetmotor, callees
import tsParser from "@typescript-eslint/parser";
import { TSESLint } from "@typescript-eslint/utils";

import { unindent } from "eslint-vitest-rule-tester";
import type { InvalidTestCase, ValidTestCase } from "eslint-vitest-rule-tester";
import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, it } from "vitest";

import { run } from "../test.ts";
import { namingConvention, RULE_NAME } from "./rule.ts";
import type { Options } from "./rule.ts";

// Shared options for the contextual-type-dictated name cases: only object
// literal members are configured, so any skip/report comes from that path.
const dictatedNameOptions: Options = [
	{
		format: ["camelCase"],
		selector: ["objectLiteralMethod", "objectLiteralProperty"],
	},
];

const valid: Array<ValidTestCase> = [
	{
		code: `
        import { Readable } from "node:stream";
        class Stream extends Readable { override _read() {} }
      `,
		options: [
			{ format: ["camelCase"], selector: "method" },
			{ format: null, modifiers: ["override"], selector: "classMethod" },
		],
	},
	{
		code: `
        import { Readable } from "node:stream";
        class Stream extends Readable { override _read() {} }
      `,
		options: [
			{ format: null, modifiers: ["override"], selector: "classMethod" },
			{ format: ["camelCase"], selector: "memberLike" },
		],
	},
	{
		code: "class Example { snake_case = 0; }",
		options: [
			{ format: ["camelCase"], selector: "property" },
			{ format: ["snake_case"], selector: "classProperty" },
		],
	},
	{
		code: `
        const child_process = require('child_process');
      `,
		options: [
			{
				filter: {
					match: false,
					regex: "child_process",
				},
				format: ["camelCase"],
				selector: "default",
			},
		],
	},
	{
		code: `
        declare const ANY_UPPER_CASE: any;
        declare const ANY_UPPER_CASE: any | null;
        declare const ANY_UPPER_CASE: any | null | undefined;

        declare const string_camelCase: string;
        declare const string_camelCase: string | null;
        declare const string_camelCase: string | null | undefined;
        declare const string_camelCase: 'a' | null | undefined;
        declare const string_camelCase: string | 'a' | null | undefined;

        declare const number_camelCase: number;
        declare const number_camelCase: number | null;
        declare const number_camelCase: number | null | undefined;
        declare const number_camelCase: 1 | null | undefined;
        declare const number_camelCase: number | 2 | null | undefined;

        declare const boolean_camelCase: boolean;
        declare const boolean_camelCase: boolean | null;
        declare const boolean_camelCase: boolean | null | undefined;
        declare const boolean_camelCase: true | null | undefined;
        declare const boolean_camelCase: false | null | undefined;
        declare const boolean_camelCase: true | false | null | undefined;
      `,
		options: [
			{
				format: ["UPPER_CASE"],
				modifiers: ["const"],
				prefix: ["ANY_"],
				selector: "variable",
			},
			{
				format: ["camelCase"],
				prefix: ["string_"],
				selector: "variable",
				types: ["string"],
			},
			{
				format: ["camelCase"],
				prefix: ["number_"],
				selector: "variable",
				types: ["number"],
			},
			{
				format: ["camelCase"],
				prefix: ["boolean_"],
				selector: "variable",
				types: ["boolean"],
			},
		],
	},
	{
		code: `
        let foo = 'a';
        const _foo = 1;
        interface Foo {}
        class Bar {}
        function foo_function_bar() {}
      `,
		options: [
			{
				custom: {
					match: false,
					regex: /^unused_\w/.source,
				},
				format: ["camelCase"],
				leadingUnderscore: "allow",
				selector: "default",
			},
			{
				custom: {
					match: false,
					regex: /^I[A-Z]/.source,
				},
				format: ["PascalCase"],
				selector: "typeLike",
			},
			{
				custom: {
					match: true,
					regex: /_function_/.source,
				},
				format: ["snake_case"],
				leadingUnderscore: "allow",
				selector: "function",
			},
		],
	},
	{
		code: `
        let foo = 'a';
        const _foo = 1;
        interface foo {}
        class bar {}
        function fooFunctionBar() {}
        function _fooFunctionBar() {}
      `,
		options: [
			{
				custom: {
					match: false,
					regex: /^unused_\w/.source,
				},
				format: ["camelCase"],
				leadingUnderscore: "allow",
				selector: ["default", "typeLike", "function"],
			},
		],
	},
	{
		code: `
        const match = 'test'.match(/test/);
        const [, key, value] = match;
      `,
		options: [
			{
				format: ["camelCase"],
				selector: "default",
			},
		],
	},
	// no format selector
	{
		code: "const snake_case = 1;",
		options: [
			{
				format: ["camelCase"],
				selector: "default",
			},
			{
				format: null,
				selector: "variable",
			},
		],
	},
	{
		code: "const snake_case = 1;",
		options: [
			{
				format: ["camelCase"],
				selector: "default",
			},
			{
				format: [],
				selector: "variable",
			},
		],
	},
	// https://github.com/typescript-eslint/typescript-eslint/issues/1478
	{
		code: `
        const child_process = require('child_process');
      `,
		options: [
			{ format: ["camelCase", "UPPER_CASE"], selector: "variable" },
			{
				filter: "child_process",
				format: ["snake_case"],
				selector: "variable",
			},
		],
	},
	{
		code: `
        const foo = {
          'Property-Name': 'asdf',
        };
      `,
		options: [
			{
				filter: {
					match: false,
					regex: /-/.source,
				},
				format: ["strictCamelCase"],
				selector: "default",
			},
		],
	},
	{
		code: `
        const foo = {
          'Property-Name': 'asdf',
        };
      `,
		options: [
			{
				filter: {
					match: false,
					regex: /^(Property-Name)$/.source,
				},
				format: ["strictCamelCase"],
				selector: "default",
			},
		],
	},
	{
		code: `
        let isFoo = 1;
        class foo {
          shouldBoo: number;
        }
      `,
		options: [
			{
				format: ["PascalCase"],
				prefix: ["is", "should", "has", "can", "did", "will"],
				selector: ["variable", "parameter", "property", "accessor"],
				types: ["number"],
			},
		],
	},
	{
		code: `
        class foo {
          private readonly FooBoo: boolean;
        }
      `,
		options: [
			{
				format: ["PascalCase"],
				modifiers: ["private", "readonly"],
				selector: ["property", "accessor"],
				types: ["boolean"],
			},
		],
	},
	{
		code: `
        class foo {
          private fooBoo: number;
        }
      `,
		options: [
			{
				format: ["camelCase"],
				modifiers: ["private"],
				selector: ["property", "accessor"],
			},
		],
	},
	{
		code: `
        const isfooBar = 1;
        function fun(goodfunFoo: number) {}
        class foo {
          private VanFooBar: number;
        }
      `,
		options: [
			{
				format: ["StrictPascalCase"],
				modifiers: ["private"],
				prefix: ["Van"],
				selector: ["property", "accessor"],
			},
			{
				format: ["camelCase"],
				prefix: ["is", "good"],
				selector: ["variable", "parameter"],
				types: ["number"],
			},
		],
	},
	{
		code: `
        class SomeClass {
          static OtherConstant = 'hello';
        }

        export const { OtherConstant: otherConstant } = SomeClass;
      `,
		options: [
			{ format: ["PascalCase"], selector: "property" },
			{ format: ["camelCase"], selector: "variable" },
		],
	},
	// treat properties with function expressions as typeMethod
	{
		code: `
        interface SOME_INTERFACE {
          SomeMethod: () => void;

          some_property: string;
        }
      `,
		options: [
			{
				format: ["UPPER_CASE"],
				selector: "default",
			},
			{
				format: ["PascalCase"],
				selector: "typeMethod",
			},
			{
				format: ["snake_case"],
				selector: "typeProperty",
			},
		],
	},
	{
		code: `
        type Ignored = {
          ignored_due_to_modifiers: string;
          readonly FOO: string;
        };
      `,
		options: [
			{
				format: ["UPPER_CASE"],
				modifiers: ["readonly"],
				selector: "typeProperty",
			},
		],
	},
	{
		code: `
        const camelCaseVar = 1;
        enum camelCaseEnum {}
        class camelCaseClass {}
        function camelCaseFunction() {}
        interface camelCaseInterface {}
        type camelCaseType = {};
        export const PascalCaseVar = 1;
        export enum PascalCaseEnum {}
        export class PascalCaseClass {}
        export function PascalCaseFunction() {}
        export interface PascalCaseInterface {}
        export type PascalCaseType = {};
      `,
		options: [
			{ format: ["camelCase"], selector: "default" },
			{
				format: ["PascalCase"],
				modifiers: ["exported"],
				selector: "variable",
			},
			{
				format: ["PascalCase"],
				modifiers: ["exported"],
				selector: "function",
			},
			{
				format: ["PascalCase"],
				modifiers: ["exported"],
				selector: "class",
			},
			{
				format: ["PascalCase"],
				modifiers: ["exported"],
				selector: "interface",
			},
			{
				format: ["PascalCase"],
				modifiers: ["exported"],
				selector: "typeAlias",
			},
			{
				format: ["PascalCase"],
				modifiers: ["exported"],
				selector: "enum",
			},
		],
	},
	{
		code: `
        const camelCaseVar = 1;
        enum camelCaseEnum {}
        class camelCaseClass {}
        function camelCaseFunction() {}
        interface camelCaseInterface {}
        type camelCaseType = {};
        const PascalCaseVar = 1;
        enum PascalCaseEnum {}
        class PascalCaseClass {}
        function PascalCaseFunction() {}
        interface PascalCaseInterface {}
        type PascalCaseType = {};
        export {
          PascalCaseVar,
          PascalCaseEnum,
          PascalCaseClass,
          PascalCaseFunction,
          PascalCaseInterface,
          PascalCaseType,
        };
      `,
		options: [
			{ format: ["camelCase"], selector: "default" },
			{
				format: ["PascalCase"],
				modifiers: ["exported"],
				selector: "variable",
			},
			{
				format: ["PascalCase"],
				modifiers: ["exported"],
				selector: "function",
			},
			{
				format: ["PascalCase"],
				modifiers: ["exported"],
				selector: "class",
			},
			{
				format: ["PascalCase"],
				modifiers: ["exported"],
				selector: "interface",
			},
			{
				format: ["PascalCase"],
				modifiers: ["exported"],
				selector: "typeAlias",
			},
			{
				format: ["PascalCase"],
				modifiers: ["exported"],
				selector: "enum",
			},
		],
	},
	{
		code: `
        {
          const camelCaseVar = 1;
          function camelCaseFunction() {}
          declare function camelCaseDeclaredFunction();
        }
        const PascalCaseVar = 1;
        function PascalCaseFunction() {}
        declare function PascalCaseDeclaredFunction();
      `,
		options: [
			{ format: ["camelCase"], selector: "default" },
			{
				format: ["PascalCase"],
				modifiers: ["global"],
				selector: "variable",
			},
			{
				format: ["PascalCase"],
				modifiers: ["global"],
				selector: "function",
			},
		],
	},
	{
		code: `
        const { some_name1 } = {};
        const { ignore: IgnoredDueToModifiers1 } = {};
        const { some_name2 = 2 } = {};
        const IgnoredDueToModifiers2 = 1;
      `,
		options: [
			{
				format: ["PascalCase"],
				selector: "default",
			},
			{
				format: ["snake_case"],
				modifiers: ["destructured"],
				selector: "variable",
			},
		],
	},
	{
		code: `
        const { some_name1 } = {};
        const { ignore: IgnoredDueToModifiers1 } = {};
        const { some_name2 = 2 } = {};
        const IgnoredDueToModifiers2 = 1;
      `,
		options: [
			{
				format: ["PascalCase"],
				selector: "default",
			},
			{
				format: null,
				modifiers: ["destructured"],
				selector: "variable",
			},
		],
	},
	{
		code: `
        export function Foo(
          { aName },
          { anotherName = 1 },
          { ignored: IgnoredDueToModifiers1 },
          { ignored: IgnoredDueToModifiers1 = 2 },
          IgnoredDueToModifiers2,
        ) {}
      `,
		options: [
			{
				format: ["PascalCase"],
				selector: "default",
			},
			{
				format: ["camelCase"],
				modifiers: ["destructured"],
				selector: "parameter",
			},
		],
	},
	{
		code: `
        class Ignored {
          private static abstract readonly some_name;
          IgnoredDueToModifiers = 1;
        }
      `,
		options: [
			{
				format: ["PascalCase"],
				selector: "default",
			},
			{
				format: ["snake_case"],
				modifiers: ["static", "readonly"],
				selector: "classProperty",
			},
		],
	},
	{
		code: `
        class Ignored {
          constructor(
            private readonly some_name,
            IgnoredDueToModifiers,
          ) {}
        }
      `,
		options: [
			{
				format: ["PascalCase"],
				selector: "default",
			},
			{
				format: ["snake_case"],
				modifiers: ["readonly"],
				selector: "parameterProperty",
			},
		],
	},
	{
		code: `
        class Ignored {
          private static abstract some_name();
          IgnoredDueToModifiers() {}
        }
      `,
		options: [
			{
				format: ["PascalCase"],
				selector: "default",
			},
			{
				format: ["snake_case"],
				modifiers: ["abstract", "static"],
				selector: "classMethod",
			},
		],
	},
	{
		code: `
        class Ignored {
          private static get some_name() {}
          get IgnoredDueToModifiers() {}
        }
      `,
		options: [
			{
				format: ["PascalCase"],
				selector: "default",
			},
			{
				format: ["snake_case"],
				modifiers: ["private", "static"],
				selector: "accessor",
			},
		],
	},
	{
		code: `
        abstract class some_name {}
        class IgnoredDueToModifier {}
      `,
		options: [
			{
				format: ["PascalCase"],
				selector: "default",
			},
			{
				format: ["snake_case"],
				modifiers: ["abstract"],
				selector: "class",
			},
		],
	},
	{
		code: `
        const UnusedVar = 1;
        function UnusedFunc(
          // this line is intentionally broken out
          UnusedParam: string,
        ) {}
        class UnusedClass {}
        interface UnusedInterface {}
        type UnusedType<
          // this line is intentionally broken out
          UnusedTypeParam,
        > = {};

        export const used_var = 1;
        export function used_func(
          // this line is intentionally broken out
          used_param: string,
        ) {
          return used_param;
        }
        export class used_class {}
        export interface used_interface {}
        export type used_type<
          // this line is intentionally broken out
          used_typeparam,
        > = used_typeparam;
      `,
		options: [
			{
				format: ["snake_case"],
				selector: "default",
			},
			{
				format: ["PascalCase"],
				modifiers: ["unused"],
				selector: "default",
			},
		],
	},
	{
		code: `
        const ignored1 = {
          'a a': 1,
          'b b'() {},
          get 'c c'() {
            return 1;
          },
          set 'd d'(value: string) {},
        };
        class ignored2 {
          'a a' = 1;
          'b b'() {}
          get 'c c'() {
            return 1;
          }
          set 'd d'(value: string) {}
        }
        interface ignored3 {
          'a a': 1;
          'b b'(): void;
        }
        type ignored4 = {
          'a a': 1;
          'b b'(): void;
        };
        enum ignored5 {
          'a a',
        }
      `,
		options: [
			{
				format: ["snake_case"],
				selector: "default",
			},
			{
				format: null,
				modifiers: ["requiresQuotes"],
				selector: "default",
			},
		],
	},
	{
		code: `
        const ignored1 = {
          'a a': 1,
          'b b'() {},
          get 'c c'() {
            return 1;
          },
          set 'd d'(value: string) {},
        };
        class ignored2 {
          'a a' = 1;
          'b b'() {}
          get 'c c'() {
            return 1;
          }
          set 'd d'(value: string) {}
        }
        interface ignored3 {
          'a a': 1;
          'b b'(): void;
        }
        type ignored4 = {
          'a a': 1;
          'b b'(): void;
        };
        enum ignored5 {
          'a a',
        }
      `,
		options: [
			{
				format: ["snake_case"],
				selector: "default",
			},
			{
				format: null,
				modifiers: ["requiresQuotes"],
				selector: [
					"classProperty",
					"objectLiteralProperty",
					"typeProperty",
					"classMethod",
					"objectLiteralMethod",
					"typeMethod",
					"accessor",
					"enumMember",
				],
			},
			// making sure the `requiresQuotes` modifier appropriately overrides
			// this
			{
				format: ["PascalCase"],
				selector: [
					"classProperty",
					"objectLiteralProperty",
					"typeProperty",
					"classMethod",
					"objectLiteralMethod",
					"typeMethod",
					"accessor",
					"enumMember",
				],
			},
		],
	},
	{
		code: `
        const obj = {
          Foo: 42,
          Bar() {
            return 42;
          },
        };
      `,
		options: [
			{
				format: ["camelCase"],
				selector: "memberLike",
			},
			{
				format: ["PascalCase"],
				selector: "property",
			},
			{
				format: ["PascalCase"],
				selector: "method",
			},
		],
	},
	{
		code: `
        const obj = {
          Bar() {
            return 42;
          },
          async async_bar() {
            return 42;
          },
        };
        class foo {
          public Bar() {
            return 42;
          }
          public async async_bar() {
            return 42;
          }
        }
        abstract class foo {
          public abstract Bar();
          public abstract async async_bar();
        }
      `,
		options: [
			{
				format: ["camelCase"],
				selector: "memberLike",
			},
			{
				format: ["snake_case"],
				modifiers: ["async"],
				selector: ["method", "objectLiteralMethod"],
			},
			{
				format: ["PascalCase"],
				selector: "method",
			},
		],
	},
	{
		code: `
        const async_bar1 = async () => {};
        async function async_bar2() {}
        const async_bar3 = async function async_bar4() {};
      `,
		options: [
			{
				format: ["camelCase"],
				selector: "memberLike",
			},
			{
				format: ["PascalCase"],
				selector: "method",
			},
			{
				format: ["snake_case"],
				modifiers: ["async"],
				selector: ["variable"],
			},
		],
	},
	{
		code: `
        class foo extends bar {
          public someAttribute = 1;
          public override some_attribute_override = 1;
          public someMethod() {
            return 42;
          }
          public override some_method_override2() {
            return 42;
          }
        }
        abstract class foo extends bar {
          public abstract someAttribute: string;
          public abstract override some_attribute_override: string;
          public abstract someMethod(): string;
          public abstract override some_method_override2(): string;
        }
      `,
		options: [
			{
				format: ["camelCase"],
				selector: "memberLike",
			},
			{
				format: ["snake_case"],
				modifiers: ["override"],
				selector: ["memberLike"],
			},
		],
	},
	{
		code: `
        class foo {
          private someAttribute = 1;
          #some_attribute = 1;

          private someMethod() {}
          #some_method() {}
        }
      `,
		options: [
			{
				format: ["camelCase"],
				selector: "memberLike",
			},
			{
				format: ["snake_case"],
				modifiers: ["#private"],
				selector: ["memberLike"],
			},
		],
	},
	{
		code: "import * as FooBar from 'foo_bar';",
		options: [
			{
				format: ["PascalCase"],
				selector: ["import"],
			},
			{
				format: ["camelCase"],
				modifiers: ["default"],
				selector: ["import"],
			},
		],
	},
	{
		code: "import fooBar from 'foo_bar';",
		options: [
			{
				format: ["PascalCase"],
				selector: ["import"],
			},
			{
				format: ["camelCase"],
				modifiers: ["default"],
				selector: ["import"],
			},
		],
	},
	{
		code: "import { default as fooBar } from 'foo_bar';",
		options: [
			{
				format: ["PascalCase"],
				selector: ["import"],
			},
			{
				format: ["camelCase"],
				modifiers: ["default"],
				selector: ["import"],
			},
		],
	},
	{
		code: "import { foo_bar } from 'foo_bar';",
		options: [
			{
				format: ["PascalCase"],
				selector: ["import"],
			},
			{
				format: ["camelCase"],
				modifiers: ["default"],
				selector: ["import"],
			},
		],
	},
	{
		code: "import { \"🍎\" as Foo } from 'foo_bar';",
		options: [
			{
				format: ["PascalCase"],
				selector: ["import"],
			},
		],
	},
	// objectStyleEnum tests
	{
		code: `
        const COLORS = { RED: 'red', BLUE: 'blue' } as const;
        const STATUS_CODES = { OK: 200, NOT_FOUND: 404 } as const;
        const API_ENDPOINTS = { USER: '/api/user', ORDER: '/api/order' } as const;
      `,
		options: [
			{
				format: ["UPPER_CASE"],
				selector: "objectStyleEnum",
			},
		],
	},
	{
		code: `
        const Colors = { Red: 'red', Blue: 'blue' } as const;
        const StatusCodes = { Ok: 200, NotFound: 404 } as const;
      `,
		options: [
			{
				format: ["PascalCase"],
				selector: "objectStyleEnum",
			},
		],
	},
	{
		code: `
        const colors = { red: 'red', blue: 'blue' } as const;
        const statusCodes = { ok: 200, notFound: 404 } as const;
      `,
		options: [
			{
				format: ["camelCase"],
				selector: "objectStyleEnum",
			},
		],
	},
	{
		code: `
        export const GLOBAL_COLORS = { RED: 'red', BLUE: 'blue' } as const;
        const localColors = { red: 'red', blue: 'blue' } as const;
      `,
		options: [
			{
				format: ["UPPER_CASE"],
				modifiers: ["exported"],
				selector: "objectStyleEnum",
			},
			{
				format: ["camelCase"],
				selector: "objectStyleEnum",
			},
		],
	},
	// objectStyleEnum: a `satisfies`-wrapped const assertion is the intended
	// foreign-contract escape, not an objectStyleEnum - the container is
	// validated as a plain `variable` instead
	{
		code: "const optionsArgPosition = { exec: 1, spawn: 2 } as const satisfies Record<string, number>;",
		options: [
			{ format: ["camelCase"], selector: "variable" },
			{ format: ["UPPER_CASE"], selector: "objectStyleEnum" },
			{ format: ["camelCase"], selector: "objectLiteralProperty" },
		],
	},
	// objectStyleEnum: keys are validated as enumMembers, not
	// objectLiteralProperty - PascalCase keys pass an enumMember rule that a
	// camelCase objectLiteralProperty rule would reject
	{
		code: "const COLORS = { Red: 'red', Blue: 'blue' } as const;",
		options: [
			{ format: ["UPPER_CASE"], selector: "objectStyleEnum" },
			{ format: ["PascalCase"], selector: "enumMember" },
			{ format: ["camelCase"], selector: "objectLiteralProperty" },
		],
	},
	// objectStyleEnum: only the object's own top-level keys are enumMembers -
	// a nested object literal's keys are ordinary objectLiteralProperty names
	{
		code: "const CONFIG = { Nested: { red: 'red' } } as const;",
		options: [
			{ format: ["UPPER_CASE"], selector: "objectStyleEnum" },
			{ format: ["PascalCase"], selector: "enumMember" },
			{ format: ["camelCase"], selector: "objectLiteralProperty" },
		],
	},
	// objectStyleEnum: a type annotation on the binding doesn't opt out of
	// objectStyleEnum classification - only `satisfies` does
	{
		code: "interface Options { EXEC: number } const CONFIG: Options = { EXEC: 1 } as const;",
		options: [{ format: ["UPPER_CASE"], selector: "objectStyleEnum" }],
	},
	// constAsserted modifier: pins a format on const-asserted data objects,
	// reached in practice via the `satisfies`-wrapped form (bare const
	// assertions are claimed by the objectStyleEnum validator first)
	{
		code: "const OPTIONS_ARG_POSITION = { exec: 1, spawn: 2 } as const satisfies Record<string, number>;",
		options: [
			{ format: ["UPPER_CASE"], modifiers: ["constAsserted"], selector: "variable" },
			{ format: ["camelCase"], selector: "variable" },
		],
	},
	// constAsserted modifier: an ordinary variable (no const assertion) isn't
	// swept into the constAsserted-specific rule
	{
		code: "const notConstAsserted = { exec: 1 };",
		options: [
			{ format: ["UPPER_CASE"], modifiers: ["constAsserted"], selector: "variable" },
			{ format: ["camelCase"], selector: "variable" },
		],
	},
	// constAsserted modifier: a bare const assertion is claimed by the
	// objectStyleEnum validator, so a constAsserted `variable` rule never
	// applies to it even though the name would fail that rule's format
	{
		code: "const COLORS = { RED: 'red' } as const;",
		options: [
			{ format: ["UPPER_CASE"], selector: "objectStyleEnum" },
			{ format: ["PascalCase"], modifiers: ["constAsserted"], selector: "variable" },
		],
	},
	// objectStyleEnumMember: members of a bare const-asserted object and members
	// of a real enum can be configured independently
	{
		code: unindent`
			const LOVE_KICK_TIMINGS = { chargeStartTime: 0.7, duration: 4 } as const;
			enum UnitState { Idle, Attacking }
		`,
		options: [
			{ format: ["UPPER_CASE"], selector: "objectStyleEnum" },
			{ format: ["strictCamelCase"], selector: "objectStyleEnumMember" },
			{ format: ["StrictPascalCase"], selector: "enumMember" },
		],
	},
	// objectStyleEnumMember: with no config of its own it falls back to the
	// `enumMember` config, so a pre-existing enumMember rule keeps governing
	// object-style enum keys
	{
		code: unindent`
			const Status = { Ready: "ready" } as const;
			enum RealStatus { Ready }
		`,
		options: [{ format: ["StrictPascalCase"], selector: "enumMember" }],
	},
	// objectStyleEnumMember: `format: null` opts object-style enum keys out of
	// the `enumMember` fallback without loosening real enum members
	{
		code: "const TIMINGS = { chargeStartTime: 0.7 } as const;",
		options: [
			{ format: null, selector: "objectStyleEnumMember" },
			{ format: ["StrictPascalCase"], selector: "enumMember" },
		],
	},
	// objectStyleEnumMember: `satisfies` still escapes - the keys of a
	// satisfies-wrapped object are dictated by the contextual type, so the
	// objectStyleEnumMember format never applies to them
	{
		code: "interface BasePart { CanCollide: boolean } const EXPECTED_PART_PROPERTIES = { CanCollide: false } as const satisfies Partial<BasePart>;",
		options: [
			{ format: ["strictCamelCase"], selector: "objectStyleEnumMember" },
			{ format: ["strictCamelCase"], selector: "objectLiteralProperty" },
		],
	},
	// objectStyleEnumMember: a key dictated by the binding's type annotation
	// is exempt, even though the object is still an objectStyleEnum
	{
		code: "interface BasePart { CanCollide: boolean } const PART: BasePart = { CanCollide: false } as const;",
		options: [
			{ format: ["UPPER_CASE"], selector: "objectStyleEnum" },
			{ format: ["strictCamelCase"], selector: "objectStyleEnumMember" },
		],
	},
	// objectLiteralProperty: a dictated name is exempt from every check, not
	// only the format - here a `types`-scoped underscore rule
	{
		code: "interface Config { _Flag: boolean } const config: Config = { _Flag: true };",
		options: [
			{
				format: null,
				leadingUnderscore: "forbid",
				selector: "objectLiteralProperty",
				types: ["boolean"],
			},
		],
	},
	// @external: skips validation for every typeProperty/typeMethod of the
	// tagged declaration; the declaration's own name is still validated
	{
		code: unindent`
			/**
			 * @external
			 */
			interface WireFormat {
				user_id: string;
				get_name(): string;
			}
		`,
		options: [
			{ format: ["PascalCase"], selector: "interface" },
			{ format: ["PascalCase"], selector: ["typeProperty", "typeMethod"] },
		],
	},
	// @external: nested type literals inherit the tag from the enclosing
	// declaration - foreign formats nest
	{
		code: unindent`
			/**
			 * @external
			 */
			type WireFormat = { user_id: string; nested: { session_id: string } };
		`,
		options: [{ format: ["PascalCase"], selector: "typeProperty" }],
	},
	// @external: a single property can be tagged directly, exempting just
	// that member
	{
		code: unindent`
			interface Config {
				/** @external */
				user_id: string;
				DisplayName: string;
			}
		`,
		options: [{ format: ["PascalCase"], selector: "typeProperty" }],
	},
	// @external: survives an `export` wrapper (the JSDoc precedes `export`,
	// not the declaration)
	{
		code: unindent`
			/**
			 * @external
			 */
			export interface WireFormat {
				user_id: string;
			}
		`,
		options: [{ format: ["PascalCase"], selector: "typeProperty" }],
	},
	// Interface implementation should allow any naming format
	{
		code: `
        interface ILogEventSink {
          Emit(message: any): void;
          Process(data: string): string;
        }

        class LogEventOutputSink implements ILogEventSink {
          public Emit(message: any): void {
            console.log(message);
          }

          public Process(data: string): string {
            return data.toUpperCase();
          }
        }
      `,
		options: [
			{
				format: ["strictCamelCase"],
				selector: ["function", "classMethod"],
			},
		],
	},
	// Multiple interface implementation
	{
		code: `
        interface IDisposable {
          Dispose(): void;
        }

        interface ILogger {
          LogInfo(message: string): void;
          LogError(error: Error): void;
        }

        class FileLogger implements IDisposable, ILogger {
          public Dispose(): void {}
          public LogInfo(message: string): void {}
          public LogError(error: Error): void {}

          // Regular methods should still follow naming rules
          private formatMessage(msg: string): string {
            return msg;
          }
        }
      `,
		options: [
			{
				format: ["strictCamelCase"],
				selector: ["function", "classMethod"],
			},
		],
	},
	// Interface with generic methods
	{
		code: `
        interface IRepository<T> {
          GetById(id: string): T | null;
          SaveEntity(entity: T): void;
        }

        class UserRepository implements IRepository<User> {
          public GetById(id: string): User | null {
            return null;
          }

          public SaveEntity(entity: User): void {
            // save logic
          }
        }
      `,
		options: [
			{
				format: ["strictCamelCase"],
				selector: ["function", "classMethod"],
			},
		],
	},
	{
		// type reference (loose name-only) - matches Entity from a typed call
		code: "type Entity<TData = unknown> = { readonly __type: TData }; declare const world: { component<T = unknown>(): Entity<T> }; const Health = world.component();",
		options: [
			{
				format: ["PascalCase"],
				modifiers: ["const"],
				selector: "variable",
				types: [{ name: "Entity" }],
			},
		],
	},
	{
		// type reference - matches an alias chain through a Tag subtype
		code: "type Entity<TData = unknown> = { readonly __type: TData }; type TagDiscriminator = { readonly __tag: true }; type Tag = Entity<TagDiscriminator>; declare function registerTag(): Tag; const Dead = registerTag();",
		options: [
			{
				format: ["PascalCase"],
				modifiers: ["const"],
				selector: "variable",
				types: [{ name: "Entity" }],
			},
		],
	},
	{
		// type reference - matches branded Pair from pair()
		code: "type Pair<P = unknown, O = unknown> = { readonly __pred: P; readonly __obj: O }; declare function pair<P, O>(p: P, o: O): Pair<P, O>; const MaxHealth = pair(1, 2);",
		options: [
			{
				format: ["PascalCase"],
				modifiers: ["const"],
				selector: "variable",
				types: [{ name: "Pair" }],
			},
		],
	},
	{
		// type reference - single config allows multiple referenced types
		code: "type Entity<TData = unknown> = { readonly __type: TData }; type Pair<P = unknown, O = unknown> = { readonly __pred: P; readonly __obj: O }; declare function component<T = unknown>(): Entity<T>; declare function pair<P, O>(p: P, o: O): Pair<P, O>; const Health = component(); const MaxHealth = pair(1, 2);",
		options: [
			{
				format: ["PascalCase"],
				modifiers: ["const"],
				selector: "variable",
				types: [{ name: "Entity" }, { name: "Pair" }],
			},
		],
	},
	{
		// type reference - union of (Entity | Pair) matches when each arm hits
		// some configured type
		code: "type Entity<TData = unknown> = { readonly __type: TData }; type Pair<P = unknown, O = unknown> = { readonly __pred: P; readonly __obj: O }; type Id<T = unknown> = Entity<T> | Pair<T, unknown>; declare function resolveId<T>(): Id<T>; const ResolvedId = resolveId();",
		options: [
			{
				format: ["PascalCase"],
				modifiers: ["const"],
				selector: "variable",
				types: [{ name: "Entity" }, { name: "Pair" }],
			},
		],
	},
	{
		// type reference - optional union flows through getNonNullableType
		code: "type Entity<TData = unknown> = { readonly __type: TData }; declare function component<T = unknown>(): Entity<T> | undefined; const Health = component();",
		options: [
			{
				format: ["PascalCase"],
				modifiers: ["const"],
				selector: "variable",
				types: [{ name: "Entity" }],
			},
		],
	},
	{
		// type reference miss - non-Entity type falls back to default rule
		code: "const myCount: number = 1;",
		options: [
			{
				format: ["PascalCase"],
				modifiers: ["const"],
				selector: "variable",
				types: [{ name: "Entity" }],
			},
			{ format: ["camelCase"], selector: "variable" },
		],
	},
	{
		// type reference - structural type (no nominal brand symbol) matches by
		// alias name alone; confirms the matcher does not rely on a brand pattern
		code: "type ServerEvents<T> = { fire(event: keyof T): void }; declare function createServer<T>(handlers: T): ServerEvents<T>; const Events = createServer({ x: 1 });",
		options: [
			{
				format: ["PascalCase"],
				modifiers: ["const"],
				selector: "variable",
				types: [{ name: "ServerEvents" }],
			},
		],
	},
	{
		// type reference - nested union INSIDE an intersection matches via the
		// recursive union branch
		code: "type Entity<T = unknown> = { readonly __type: T }; type Pair<P = unknown, O = unknown> = { readonly __pred: P; readonly __obj: O }; type Inner = Pair<1, 2> | Pair<3, 4>; type Combined = Entity<unknown> & Inner; declare function make(): Combined; const Made = make();",
		options: [
			{
				format: ["PascalCase"],
				modifiers: ["const"],
				selector: "variable",
				types: [{ name: "Entity" }, { name: "Pair" }],
			},
		],
	},
	{
		// returns matcher - anonymous function type matched by its return type
		code: "type Node = { readonly __node: true }; declare function createProbe(): (props: { label: string }) => Node; const Probe = createProbe();",
		options: [
			{
				format: ["PascalCase"],
				modifiers: ["const"],
				selector: "variable",
				types: [{ returns: { name: "Node" } }],
			},
		],
	},
	{
		// returns matcher - nullable return type matches via the union branch
		code: "type Node = { readonly __node: true }; declare function createProbe(): () => Node | undefined; const Probe = createProbe();",
		options: [
			{
				format: ["PascalCase"],
				modifiers: ["const"],
				selector: "variable",
				types: [{ returns: { name: "Node" } }],
			},
		],
	},
	{
		// returns matcher - combined with `name`: both constraints hold
		code: "type Node = { readonly __node: true }; type Component = () => Node; declare function make(): Component; const Probe = make();",
		options: [
			{
				format: ["PascalCase"],
				modifiers: ["const"],
				selector: "variable",
				types: [{ name: "Component", returns: { name: "Node" } }],
			},
		],
	},
	{
		// returns matcher - non-callable type falls back to the default rule
		code: "const myCount: number = 1;",
		options: [
			{
				format: ["PascalCase"],
				modifiers: ["const"],
				selector: "variable",
				types: [{ returns: { name: "Node" } }],
			},
			{ format: ["camelCase"], selector: "variable" },
		],
	},
	{
		// returns matcher on typeMethod - interface methods returning a component
		// type get their own format; other methods keep the base format
		code: "type Node = { readonly __node: true }; interface Api { FluxProvider(props: { x: number }): Node; getCount(): number; }",
		options: [
			{
				format: ["PascalCase"],
				selector: "typeMethod",
				types: [{ returns: { name: "Node" } }],
			},
			{ format: ["camelCase"], selector: "typeMethod" },
		],
	},
	{
		// returns matcher on function declarations
		code: "type Node = { readonly __node: true }; function Probe(): Node { return { __node: true } as Node; }",
		options: [
			{
				format: ["PascalCase"],
				selector: "function",
				types: [{ returns: { name: "Node" } }],
			},
			{ format: ["camelCase"], selector: "function" },
		],
	},
	{
		// fork divergence from upstream: `types` is honored (not ignored) on
		// function selectors — a function's type is never `string`, so this
		// config no longer applies to the declaration
		code: "function my_foo_bar() {}",
		options: [
			{
				format: ["PascalCase"],
				prefix: ["my", "My"],
				selector: ["variable", "function"],
				types: ["string"],
			},
		],
	},
	{
		// returns matcher on parameters - component passed as an argument
		code: "type Node = { readonly __node: true }; function mount(Component: (props: { x: number }) => Node) { return Component({ x: 1 }); }",
		options: [
			{
				format: ["PascalCase"],
				selector: "parameter",
				types: [{ returns: { name: "Node" } }],
			},
			{ format: ["camelCase"], selector: "parameter" },
		],
	},
	{
		// contextual type - names dictated by `satisfies Partial<T>` are not the
		// author's choice (mapped-type symbols), for both properties and methods
		code: "interface UserInputService { GetPropertyChangedSignal(): number; PreferredInput: number; } declare const preferred: number; const userInputService = { GetPropertyChangedSignal() { return 1; }, PreferredInput: preferred } satisfies Partial<UserInputService>;",
		options: dictatedNameOptions,
	},
	{
		// contextual type - plain `satisfies` against a non-mapped interface
		code: "interface Config { PascalProp: number } const x = { PascalProp: 1 } satisfies Config;",
		options: dictatedNameOptions,
	},
	{
		// contextual type - variable type annotation
		code: "interface Config { PascalProp: number } const x: Config = { PascalProp: 1 };",
		options: dictatedNameOptions,
	},
	{
		// contextual type - `as` assertion
		code: "interface Config { PascalProp: number } const x = { PascalProp: 1 } as Config;",
		options: dictatedNameOptions,
	},
	{
		// contextual type - call argument position
		code: "interface Config { PascalProp: number } declare function configure(config: Config): void; configure({ PascalProp: 1 });",
		options: dictatedNameOptions,
	},
	{
		// contextual type - optional parameter (`Config | undefined` is stripped
		// via getNonNullableType)
		code: "interface Config { PascalProp: number } declare function configure(config?: Config): void; configure({ PascalProp: 1 });",
		options: dictatedNameOptions,
	},
	{
		// contextual type - nested object literal inherits the contextual type
		code: "interface Outer { inner: { PascalProp: number } } const x: Outer = { inner: { PascalProp: 1 } };",
		options: dictatedNameOptions,
	},
	{
		// contextual type - return position
		code: "interface Config { PascalProp: number } function make(): Config { return { PascalProp: 1 }; } const lazy: () => Config = () => ({ PascalProp: 1 });",
		options: dictatedNameOptions,
	},
	{
		// contextual type - shorthand property (the property name is dictated;
		// the variable itself is covered by the `variable` selector, which is
		// not configured here)
		code: "interface Config { PascalProp: number } declare const PascalProp: number; const x: Config = { PascalProp };",
		options: dictatedNameOptions,
	},
	{
		// contextual type - quoted key dictated by the type (requiresQuotes
		// interplay: skip fires before modifiers are computed)
		code: "interface Config { 'Weird Name': number } const x = { 'Weird Name': 1 } satisfies Config;",
		options: dictatedNameOptions,
	},
	{
		// contextual type - numeric key
		code: "interface Config { 0: string } const x = { 0: 'a' } satisfies Config;",
		options: dictatedNameOptions,
	},
	{
		// contextual type - `Record` over a literal key union produces real
		// properties, so the exact name is dictated
		code: "const x: Record<'ExactName', number> = { ExactName: 1 };",
		options: dictatedNameOptions,
	},
	{
		// contextual type - union contextual type where the property exists in
		// only one arm (per-arm lookup, not union-wide)
		code: "interface ConfigA { OnlyA: number } interface ConfigB { onlyB: number } declare function f(x: ConfigA | ConfigB): void; f({ OnlyA: 1 });",
		options: dictatedNameOptions,
	},
	{
		// contextual type - spread siblings do not affect the lookup
		code: "interface Config { PascalProp: number; other: number } declare const base: Config; const x: Config = { ...base, PascalProp: 1 };",
		options: dictatedNameOptions,
	},
	{
		// foreign-contract hint - the fix the hint teaches actually works: a
		// mock builder that can't infer `T` from its argument gives the literal
		// no useful contextual type until `satisfies` supplies one, and then
		// both the method and the property names are dictated
		code: "interface Players { ApiEndpoint: string; GetPlayerByUserId(userId: number): undefined; } declare function fromPartial<T>(mock: Partial<Record<string, unknown>>): T; const players = fromPartial<Players>({ GetPlayerByUserId(userId: number) { return undefined; }, ApiEndpoint: 'x' } satisfies Partial<Players>);",
		options: dictatedNameOptions,
	},
	{
		// allowedWords - the word keeps its own casing inside the name so the
		// identifier can mirror the API it holds
		code: "const targetCFrame = 1;",
		options: [{ allowedWords: ["CFrame"], format: ["strictCamelCase"], selector: "variable" }],
	},
	{
		// allowedWords - matches at every hump boundary, not just the first
		code: "const fromCFrameToCFrame = 1;",
		options: [{ allowedWords: ["CFrame"], format: ["strictCamelCase"], selector: "variable" }],
	},
	{
		// allowedWords - longest word wins when two overlap: matching `RGB` alone
		// would strand the `A` next to `String`
		code: "const toRGBAString = 1;",
		options: [
			{ allowedWords: ["RGB", "RGBA"], format: ["strictCamelCase"], selector: "variable" },
		],
	},
	{
		// allowedWords - applies to StrictPascalCase too
		code: "interface CFrameUtility { value: number }",
		options: [{ allowedWords: ["CFrame"], format: ["StrictPascalCase"], selector: "typeLike" }],
	},
	{
		// allowedWords - runs on the affix-trimmed name
		code: "const getCFrame = 1;",
		options: [
			{
				allowedWords: ["CFrame"],
				format: ["StrictPascalCase"],
				prefix: ["get"],
				selector: "variable",
			},
		],
	},
	{
		// allowedWords - inherited from the shared settings list when the
		// selector does not declare its own
		code: "const targetCFrame = 1;",
		options: [{ format: ["strictCamelCase"], selector: "variable" }],
		settings: { flawless: { namingConvention: { allowedWords: ["CFrame"] } } },
	},
	{
		// allowedWords - shared settings are not schema-checked, so a mis-typed
		// value is ignored rather than fatal
		code: "const targetCframe = 1;",
		options: [{ format: ["strictCamelCase"], selector: "variable" }],
		settings: { flawless: { namingConvention: { allowedWords: "CFrame" } } },
	},
	{
		// allowedWords - the word also matches at the start of the name with its
		// first character lowercased, which is what strictCamelCase asks for
		code: "const motor6DWeld = 1;",
		options: [{ allowedWords: ["Motor6D"], format: ["strictCamelCase"], selector: "variable" }],
	},
	{
		// allowedWords - a leading word that is all capitals folds whole
		code: "const uIPadding = 1;",
		options: [
			{ allowedWords: ["UIPadding"], format: ["strictCamelCase"], selector: "variable" },
		],
	},
	{
		// allowedWords - the already-folded spelling keeps passing
		code: "const motor6dWeld = 1;",
		options: [{ allowedWords: ["Motor6D"], format: ["strictCamelCase"], selector: "variable" }],
	},
	{
		// allowedWords - the mid-name match is untouched by the leading match
		code: "const targetMotor6DPart = 1;",
		options: [{ allowedWords: ["Motor6D"], format: ["strictCamelCase"], selector: "variable" }],
	},
	{
		// allowedWords - StrictPascalCase already matched the API spelling at
		// index 0, so it is unchanged
		code: "interface Motor6DConfig { value: number }",
		options: [
			{ allowedWords: ["Motor6D"], format: ["StrictPascalCase"], selector: "typeLike" },
		],
	},
	// literal keys - a `Record` key argument names properties, so its literals
	// are validated as typeProperty; well-named ones pass
	{
		code: 'type Emitter = Record<"emitCount" | "emitDelay", number>;',
		options: [{ format: ["strictCamelCase"], selector: "typeProperty" }],
	},
	// literal keys - a named union has no literal in key position; its members
	// are validated where they are declared
	{
		code: unindent`
			type EmitterKey = "EmitCount" | "EmitDelay";
			type Emitter = Record<EmitterKey, number>;
		`,
		options: [{ format: ["strictCamelCase"], selector: "typeProperty" }],
	},
	// literal keys - an index signature names nothing
	{
		code: "type Emitter = Record<string, number>;",
		options: [{ format: ["strictCamelCase"], selector: "typeProperty" }],
	},
	// literal keys - key position only: a literal in value position is a value,
	// not a name
	{
		code: 'type Emitter<K extends string> = Record<K, "PascalValue">;',
		options: [{ format: ["strictCamelCase"], selector: "typeProperty" }],
	},
	// literal keys - `@external` on the enclosing type alias covers the literal
	// keys inside it, the same as it covers TSPropertySignature members
	{
		code: unindent`
			/**
			 * @external
			 */
			type Attributes = Record<"EmitCount" | "EmitDelay", number>;
		`,
		options: [
			{ format: ["PascalCase"], selector: "typeAlias" },
			{ format: ["strictCamelCase"], selector: "typeProperty" },
		],
	},
	// literal keys - leadingUnderscore applies, so a trimmed key is checked on
	// what is left
	{
		code: 'type Phases = Record<"_defaultPhase", number>;',
		options: [
			{
				format: ["strictCamelCase"],
				leadingUnderscore: "allowSingleOrDouble",
				selector: "typeProperty",
			},
		],
	},
	// literal keys - a key that can't be written as an identifier carries the
	// requiresQuotes modifier, so a config written for quoted names claims it
	// before the strict fallback does
	{
		code: 'type Attributes = Record<"emit-count", number>;',
		options: [
			{ format: null, modifiers: ["requiresQuotes"], selector: "typeProperty" },
			{ format: ["strictCamelCase"], selector: "typeProperty" },
		],
	},
	// literal keys - `types` matches on the type of the property the key names,
	// not on the key literal's own (always string) type
	{
		code: 'type Attributes = Record<"emitCount", number>;',
		options: [
			{ format: ["UPPER_CASE"], selector: "typeProperty", types: ["string"] },
			{ format: ["strictCamelCase"], selector: "typeProperty" },
		],
	},
	// literal keys - a bare `Record` is not readonly, so a readonly-only config
	// leaves its keys alone
	{
		code: 'type Attributes = Record<"EmitCount", number>;',
		options: [
			{
				format: ["strictCamelCase"],
				modifiers: ["readonly"],
				selector: "typeProperty",
			},
		],
	},
	// literal keys - a user-defined generic named something else is not a
	// property-naming construct
	{
		code: unindent`
			type Tagged<K extends string> = { tag: K };
			type Attributes = Tagged<"EmitCount">;
		`,
		options: [{ format: ["strictCamelCase"], selector: "typeProperty" }],
	},
	// literal keys - mapped types name properties the same way
	{
		code: 'type Emitter = { [K in "emitCount"]: number };',
		options: [{ format: ["strictCamelCase"], selector: "typeProperty" }],
	},
	// literal keys - a mapped type over a named union has no literal to check
	{
		code: unindent`
			type EmitterKey = "EmitCount";
			type Emitter = { [K in EmitterKey]: number };
		`,
		options: [{ format: ["strictCamelCase"], selector: "typeProperty" }],
	},
	// literal keys - an `as` clause renames the key, so the constraint no
	// longer names the resulting property
	{
		code: 'type Emitter = { [K in "EmitCount" as "emitCount"]: number };',
		options: [{ format: ["strictCamelCase"], selector: "typeProperty" }],
	},
];

const invalid: Array<InvalidTestCase> = [
	{
		// make sure we handle no options and apply defaults
		code: "const x_x = 1;",
		errors: [{ messageId: "doesNotMatchFormat" }],
	},
	{
		// make sure we handle empty options and apply defaults
		code: "const x_x = 1;",
		options: [],
		errors: [{ messageId: "doesNotMatchFormat" }],
	},
	{
		code: `
        const child_process = require('child_process');
      `,
		options: [
			{
				filter: {
					match: true,
					regex: "child_process",
				},
				format: ["camelCase"],
				selector: "default",
			},
		],
		errors: [{ messageId: "doesNotMatchFormat" }],
	},
	{
		code: `
        declare const any_camelCase01: any;
        declare const any_camelCase02: any | null;
        declare const any_camelCase03: any | null | undefined;
        declare const string_camelCase01: string;
        declare const string_camelCase02: string | null;
        declare const string_camelCase03: string | null | undefined;
        declare const string_camelCase04: 'a' | null | undefined;
        declare const string_camelCase05: string | 'a' | null | undefined;
        declare const number_camelCase06: number;
        declare const number_camelCase07: number | null;
        declare const number_camelCase08: number | null | undefined;
        declare const number_camelCase09: 1 | null | undefined;
        declare const number_camelCase10: number | 2 | null | undefined;
        declare const boolean_camelCase11: boolean;
        declare const boolean_camelCase12: boolean | null;
        declare const boolean_camelCase13: boolean | null | undefined;
        declare const boolean_camelCase14: true | null | undefined;
        declare const boolean_camelCase15: false | null | undefined;
        declare const boolean_camelCase16: true | false | null | undefined;
      `,
		options: [
			{
				format: ["UPPER_CASE"],
				modifiers: ["const"],
				prefix: ["any_"],
				selector: "variable",
			},
			{
				format: ["snake_case"],
				prefix: ["string_"],
				selector: "variable",
				types: ["string"],
			},
			{
				format: ["snake_case"],
				prefix: ["number_"],
				selector: "variable",
				types: ["number"],
			},
			{
				format: ["snake_case"],
				prefix: ["boolean_"],
				selector: "variable",
				types: ["boolean"],
			},
		],
		errors: Array.from({ length: 19 }, () => ({ messageId: "doesNotMatchFormatTrimmed" })),
	},
	{
		code: `
        declare const function_camelCase1: () => void;
        declare const function_camelCase2: (() => void) | null;
        declare const function_camelCase3: (() => void) | null | undefined;
        declare const function_camelCase4:
          | (() => void)
          | (() => string)
          | null
          | undefined;
      `,
		options: [
			{
				format: ["snake_case"],
				prefix: ["function_"],
				selector: "variable",
				types: ["function"],
			},
		],
		errors: Array.from({ length: 4 }, () => ({ messageId: "doesNotMatchFormatTrimmed" })),
	},
	{
		code: `
        declare const array_camelCase1: Array<number>;
        declare const array_camelCase2: ReadonlyArray<number> | null;
        declare const array_camelCase3: number[] | null | undefined;
        declare const array_camelCase4: readonly number[] | null | undefined;
        declare const array_camelCase5:
          | number[]
          | (number | string)[]
          | null
          | undefined;
        declare const array_camelCase6: [] | null | undefined;
        declare const array_camelCase7: [number] | null | undefined;
        declare const array_camelCase8:
          | readonly number[]
          | Array<string>
          | [boolean]
          | null
          | undefined;
      `,
		options: [
			{
				format: ["snake_case"],
				prefix: ["array_"],
				selector: "variable",
				types: ["array"],
			},
		],
		errors: Array.from({ length: 8 }, () => ({ messageId: "doesNotMatchFormatTrimmed" })),
	},
	{
		code: `
        let unused_foo = 'a';
        const _unused_foo = 1;
        interface IFoo {}
        class IBar {}
        function fooBar() {}
      `,
		options: [
			{
				custom: {
					match: false,
					regex: /^unused_\w/.source,
				},
				format: ["snake_case"],
				leadingUnderscore: "allow",
				selector: "default",
			},
			{
				custom: {
					match: false,
					regex: /^I[A-Z]/.source,
				},
				format: ["PascalCase"],
				selector: "typeLike",
			},
			{
				custom: {
					match: true,
					regex: /function/.source,
				},
				format: ["camelCase"],
				leadingUnderscore: "allow",
				selector: "function",
			},
		],
		errors: [
			{
				data: {
					name: "unused_foo",
					regex: "/^unused_\\w/u",
					regexMatch: "not match",
					type: "Variable",
				},
				line: 2,
				messageId: "satisfyCustom",
			},
			{
				data: {
					name: "_unused_foo",
					regex: "/^unused_\\w/u",
					regexMatch: "not match",
					type: "Variable",
				},
				line: 3,
				messageId: "satisfyCustom",
			},
			{
				data: {
					name: "IFoo",
					regex: "/^I[A-Z]/u",
					regexMatch: "not match",
					type: "Interface",
				},
				line: 4,
				messageId: "satisfyCustom",
			},
			{
				data: {
					name: "IBar",
					regex: "/^I[A-Z]/u",
					regexMatch: "not match",
					type: "Class",
				},
				line: 5,
				messageId: "satisfyCustom",
			},
			{
				data: {
					name: "fooBar",
					regex: "/function/u",
					regexMatch: "match",
					type: "Function",
				},
				line: 6,
				messageId: "satisfyCustom",
			},
		],
	},
	{
		code: `
        let unused_foo = 'a';
        const _unused_foo = 1;
        function foo_bar() {}
        interface IFoo {}
        class IBar {}
      `,
		options: [
			{
				format: ["camelCase"],
				leadingUnderscore: "allow",
				selector: ["variable", "function"],
			},
			{
				custom: {
					match: false,
					regex: /^I[A-Z]/.source,
				},
				format: ["PascalCase"],
				selector: ["class", "interface"],
			},
		],
		errors: [
			{
				data: {
					name: "unused_foo",
					formats: "camelCase",
					type: "Variable",
				},
				line: 2,
				messageId: "doesNotMatchFormat",
			},
			{
				data: {
					name: "_unused_foo",
					formats: "camelCase",
					processedName: "unused_foo",
					type: "Variable",
				},
				line: 3,
				messageId: "doesNotMatchFormatTrimmed",
			},
			{
				data: {
					name: "foo_bar",
					formats: "camelCase",
					type: "Function",
				},
				line: 4,
				messageId: "doesNotMatchFormat",
			},
			{
				data: {
					name: "IFoo",
					regex: "/^I[A-Z]/u",
					regexMatch: "not match",
					type: "Interface",
				},
				line: 5,
				messageId: "satisfyCustom",
			},
			{
				data: {
					name: "IBar",
					regex: "/^I[A-Z]/u",
					regexMatch: "not match",
					type: "Class",
				},
				line: 6,
				messageId: "satisfyCustom",
			},
		],
	},
	{
		code: `
        const foo = {
          'Property Name': 'asdf',
        };
      `,
		options: [
			{
				filter: {
					match: false,
					regex: /-/.source,
				},
				format: ["strictCamelCase"],
				selector: "default",
			},
		],
		errors: [
			{
				data: {
					name: "Property Name",
					formats: "strictCamelCase",
					type: "Object Literal Property",
				},
				line: 3,
				messageId: "doesNotMatchFormatForeignContract",
			},
		],
	},
	{
		code: `
        const myfoo_bar = 'abcs';
        function fun(myfoo: string) {}
        class foo {
          Myfoo: string;
        }
      `,
		options: [
			{
				format: ["PascalCase"],
				prefix: ["my", "My"],
				selector: ["variable", "property", "parameter"],
				types: ["string"],
			},
		],
		errors: Array.from({ length: 3 }, () => ({ messageId: "doesNotMatchFormatTrimmed" })),
	},
	{
		code: `
        class foo {
          private readonly fooBar: boolean;
        }
      `,
		options: [
			{
				format: ["PascalCase"],
				modifiers: ["private", "readonly"],
				selector: ["property", "accessor"],
			},
		],
		errors: [{ messageId: "doesNotMatchFormat" }],
	},
	{
		// `types` is honored on function selectors (fork divergence from
		// upstream, where it is silently ignored); the "function" modifier
		// matches the declaration's own callable type
		code: `
        function my_foo_bar() {}
      `,
		options: [
			{
				format: ["PascalCase"],
				prefix: ["my", "My"],
				selector: ["variable", "function"],
				types: ["function"],
			},
		],
		errors: [{ messageId: "doesNotMatchFormatTrimmed" }],
	},
	{
		code: `
        class SomeClass {
          static otherConstant = 'hello';
        }

        export const { otherConstant } = SomeClass;
      `,
		options: [
			{ format: ["PascalCase"], selector: "property" },
			{ format: ["camelCase"], selector: "variable" },
		],
		errors: [
			{
				line: 3,
				messageId: "doesNotMatchFormat",
			},
		],
	},
	{
		code: `
        declare class Foo {
          Bar(Baz: string): void;
        }
      `,
		options: [{ format: ["camelCase"], selector: "parameter" }],
		errors: [
			{
				line: 3,
				messageId: "doesNotMatchFormat",
			},
		],
	},
	{
		code: `
        export const PascalCaseVar = 1;
        export enum PascalCaseEnum {}
        export class PascalCaseClass {}
        export function PascalCaseFunction() {}
        export interface PascalCaseInterface {}
        export type PascalCaseType = {};
      `,
		options: [
			{
				format: ["snake_case"],
				selector: "default",
			},
			{
				format: ["camelCase"],
				modifiers: ["exported"],
				selector: "variable",
			},
			{
				format: ["camelCase"],
				modifiers: ["exported"],
				selector: "function",
			},
			{
				format: ["camelCase"],
				modifiers: ["exported"],
				selector: "class",
			},
			{
				format: ["camelCase"],
				modifiers: ["exported"],
				selector: "interface",
			},
			{
				format: ["camelCase"],
				modifiers: ["exported"],
				selector: "typeAlias",
			},
			{
				format: ["camelCase"],
				modifiers: ["exported"],
				selector: "enum",
			},
		],
		errors: Array.from({ length: 6 }, () => ({ messageId: "doesNotMatchFormat" })),
	},
	{
		code: `
        const PascalCaseVar = 1;
        enum PascalCaseEnum {}
        class PascalCaseClass {}
        function PascalCaseFunction() {}
        interface PascalCaseInterface {}
        type PascalCaseType = {};
        export {
          PascalCaseVar,
          PascalCaseEnum,
          PascalCaseClass,
          PascalCaseFunction,
          PascalCaseInterface,
          PascalCaseType,
        };
      `,
		options: [
			{ format: ["snake_case"], selector: "default" },
			{
				format: ["camelCase"],
				modifiers: ["exported"],
				selector: "variable",
			},
			{
				format: ["camelCase"],
				modifiers: ["exported"],
				selector: "function",
			},
			{
				format: ["camelCase"],
				modifiers: ["exported"],
				selector: "class",
			},
			{
				format: ["camelCase"],
				modifiers: ["exported"],
				selector: "interface",
			},
			{
				format: ["camelCase"],
				modifiers: ["exported"],
				selector: "typeAlias",
			},
			{
				format: ["camelCase"],
				modifiers: ["exported"],
				selector: "enum",
			},
		],
		errors: Array.from({ length: 6 }, () => ({ messageId: "doesNotMatchFormat" })),
	},
	{
		code: `
        const PascalCaseVar = 1;
        function PascalCaseFunction() {}
        declare function PascalCaseDeclaredFunction();
      `,
		options: [
			{ format: ["snake_case"], selector: "default" },
			{
				format: ["camelCase"],
				modifiers: ["global"],
				selector: "variable",
			},
			{
				format: ["camelCase"],
				modifiers: ["global"],
				selector: "function",
			},
		],
		errors: Array.from({ length: 3 }, () => ({ messageId: "doesNotMatchFormat" })),
	},
	{
		code: `
        const { some_name1 } = {};
        const { some_name2 = 2 } = {};
        const { ignored: IgnoredDueToModifiers1 } = {};
        const { ignored: IgnoredDueToModifiers2 = 3 } = {};
        const IgnoredDueToModifiers3 = 1;
      `,
		options: [
			{
				format: ["PascalCase"],
				selector: "default",
			},
			{
				format: ["UPPER_CASE"],
				modifiers: ["destructured"],
				selector: "variable",
			},
		],
		errors: Array.from({ length: 2 }, () => ({ messageId: "doesNotMatchFormat" })),
	},
	{
		code: `
        export function Foo(
          { aName },
          { anotherName = 1 },
          { ignored: IgnoredDueToModifiers1 },
          { ignored: IgnoredDueToModifiers1 = 2 },
          IgnoredDueToModifiers2,
        ) {}
      `,
		options: [
			{
				format: ["PascalCase"],
				selector: "default",
			},
			{
				format: ["UPPER_CASE"],
				modifiers: ["destructured"],
				selector: "parameter",
			},
		],
		errors: Array.from({ length: 2 }, () => ({ messageId: "doesNotMatchFormat" })),
	},
	{
		code: `
        class Ignored {
          private static abstract readonly some_name;
          IgnoredDueToModifiers = 1;
        }
      `,
		options: [
			{
				format: ["PascalCase"],
				selector: "default",
			},
			{
				format: ["UPPER_CASE"],
				modifiers: ["static", "readonly"],
				selector: "classProperty",
			},
		],
		errors: [{ messageId: "doesNotMatchFormat" }],
	},
	{
		code: `
        class Ignored {
          constructor(
            private readonly some_name,
            IgnoredDueToModifiers,
          ) {}
        }
      `,
		options: [
			{
				format: ["PascalCase"],
				selector: "default",
			},
			{
				format: ["UPPER_CASE"],
				modifiers: ["readonly"],
				selector: "parameterProperty",
			},
		],
		errors: [{ messageId: "doesNotMatchFormat" }],
	},
	{
		code: `
        class Ignored {
          private static abstract some_name();
          IgnoredDueToModifiers() {}
        }
      `,
		options: [
			{
				format: ["PascalCase"],
				selector: "default",
			},
			{
				format: ["UPPER_CASE"],
				modifiers: ["abstract", "static"],
				selector: "classMethod",
			},
		],
		errors: [{ messageId: "doesNotMatchFormat" }],
	},
	{
		code: `
        class Ignored {
          private static get some_name() {}
          get IgnoredDueToModifiers() {}
        }
      `,
		options: [
			{
				format: ["PascalCase"],
				selector: "default",
			},
			{
				format: ["UPPER_CASE"],
				modifiers: ["private", "static"],
				selector: "accessor",
			},
		],
		errors: [{ messageId: "doesNotMatchFormat" }],
	},
	{
		code: `
        abstract class some_name {}
        class IgnoredDueToModifier {}
      `,
		options: [
			{
				format: ["PascalCase"],
				selector: "default",
			},
			{
				format: ["UPPER_CASE"],
				modifiers: ["abstract"],
				selector: "class",
			},
		],
		errors: [{ messageId: "doesNotMatchFormat" }],
	},
	{
		code: `
        const UnusedVar = 1;
        function UnusedFunc(
          // this line is intentionally broken out
          UnusedParam: string,
        ) {}
        class UnusedClass {}
        interface UnusedInterface {}
        type UnusedType<
          // this line is intentionally broken out
          UnusedTypeParam,
        > = {};
      `,
		options: [
			{
				format: ["PascalCase"],
				selector: "default",
			},
			{
				format: ["snake_case"],
				modifiers: ["unused"],
				selector: "default",
			},
		],
		errors: Array.from({ length: 7 }, () => ({ messageId: "doesNotMatchFormat" })),
	},
	{
		code: `
        const ignored1 = {
          'a a': 1,
          'b b'() {},
          get 'c c'() {
            return 1;
          },
          set 'd d'(value: string) {},
        };
        class ignored2 {
          'a a' = 1;
          'b b'() {}
          get 'c c'() {
            return 1;
          }
          set 'd d'(value: string) {}
        }
        interface ignored3 {
          'a a': 1;
          'b b'(): void;
        }
        type ignored4 = {
          'a a': 1;
          'b b'(): void;
        };
        enum ignored5 {
          'a a',
        }
      `,
		options: [
			{
				format: ["snake_case"],
				selector: "default",
			},
			{
				format: ["PascalCase"],
				modifiers: ["requiresQuotes"],
				selector: "default",
			},
		],
		// the object literal's own property and method lead the list, so they
		// carry the `satisfies` hint; its accessors and every class, interface,
		// type and enum member below keep the base message
		errors: [
			{ messageId: "doesNotMatchFormatForeignContract" },
			{ messageId: "doesNotMatchFormatForeignContract" },
			...Array.from({ length: 11 }, () => ({ messageId: "doesNotMatchFormat" })),
		],
	},
	{
		code: unindent`
        type Foo = {
          'foo     Bar': string;
          '': string;
          '0': string;
          'foo': string;
          'foo-bar': string;
          '#foo-bar': string;
        };

        interface Bar {
          'boo-----foo': string;
        }
      `,
		// 6, not 7 because 'foo' is valid
		errors: Array.from({ length: 6 }, () => ({ messageId: "doesNotMatchFormat" })),
	},
	{
		code: `
        class foo {
          public Bar() {
            return 42;
          }
          public async async_bar() {
            return 42;
          }
          // ❌ error
          public async asyncBar() {
            return 42;
          }
          // ❌ error
          public AsyncBar2 = async () => {
            return 42;
          };
          // ❌ error
          public AsyncBar3 = async function () {
            return 42;
          };
        }
        abstract class foo {
          public abstract Bar(): number;
          public abstract async async_bar(): number;
          // ❌ error
          public abstract async ASYNC_BAR(): number;
        }
      `,
		options: [
			{
				format: ["camelCase"],
				selector: "memberLike",
			},
			{
				format: ["PascalCase"],
				selector: "method",
			},
			{
				format: ["snake_case"],
				modifiers: ["async"],
				selector: ["method", "objectLiteralMethod"],
			},
		],
		errors: [
			{
				data: {
					name: "asyncBar",
					formats: "snake_case",
					type: "Class Method",
				},
				messageId: "doesNotMatchFormat",
			},
			{
				data: {
					name: "AsyncBar2",
					formats: "snake_case",
					type: "Class Method",
				},
				messageId: "doesNotMatchFormat",
			},
			{
				data: {
					name: "AsyncBar3",
					formats: "snake_case",
					type: "Class Method",
				},
				messageId: "doesNotMatchFormat",
			},
			{
				data: {
					name: "ASYNC_BAR",
					formats: "snake_case",
					type: "Class Method",
				},
				messageId: "doesNotMatchFormat",
			},
		],
	},
	{
		code: `
        const obj = {
          Bar() {
            return 42;
          },
          async async_bar() {
            return 42;
          },
          // ❌ error
          async AsyncBar() {
            return 42;
          },
          // ❌ error
          AsyncBar2: async () => {
            return 42;
          },
          // ❌ error
          AsyncBar3: async function () {
            return 42;
          },
        };
      `,
		options: [
			{
				format: ["camelCase"],
				selector: "memberLike",
			},
			{
				format: ["PascalCase"],
				selector: "method",
			},
			{
				format: ["snake_case"],
				modifiers: ["async"],
				selector: ["method", "objectLiteralMethod"],
			},
		],
		errors: [
			{
				data: {
					name: "AsyncBar",
					formats: "snake_case",
					type: "Object Literal Method",
				},
				messageId: "doesNotMatchFormatForeignContract",
			},
			{
				data: {
					name: "AsyncBar2",
					formats: "snake_case",
					type: "Object Literal Method",
				},
				messageId: "doesNotMatchFormatForeignContract",
			},
			{
				data: {
					name: "AsyncBar3",
					formats: "snake_case",
					type: "Object Literal Method",
				},
				messageId: "doesNotMatchFormatForeignContract",
			},
		],
	},
	{
		code: `
        const syncbar1 = () => {};
        function syncBar2() {}
        const syncBar3 = function syncBar4() {};

        // ❌ error
        const AsyncBar1 = async () => {};
        const async_bar1 = async () => {};
        const async_bar3 = async function async_bar4() {};
        async function async_bar2() {}
        // ❌ error
        const asyncBar5 = async function async_bar6() {};
      `,
		options: [
			{
				format: ["camelCase"],
				selector: "variableLike",
			},
			{
				format: ["snake_case"],
				modifiers: ["async"],
				selector: ["variableLike"],
			},
		],
		errors: [
			{
				data: {
					name: "AsyncBar1",
					formats: "snake_case",
					type: "Variable",
				},
				messageId: "doesNotMatchFormat",
			},
			{
				data: {
					name: "asyncBar5",
					formats: "snake_case",
					type: "Variable",
				},
				messageId: "doesNotMatchFormat",
			},
		],
	},
	{
		code: `
        const syncbar1 = () => {};
        function syncBar2() {}
        const syncBar3 = function syncBar4() {};

        const async_bar1 = async () => {};
        // ❌ error
        async function asyncBar2() {}
        const async_bar3 = async function async_bar4() {};
        async function async_bar2() {}
        // ❌ error
        const async_bar3 = async function ASYNC_BAR4() {};
      `,
		options: [
			{
				format: ["camelCase"],
				selector: "variableLike",
			},
			{
				format: ["snake_case"],
				modifiers: ["async"],
				selector: ["variableLike"],
			},
		],
		errors: [
			{
				data: {
					name: "asyncBar2",
					formats: "snake_case",
					type: "Function",
				},
				messageId: "doesNotMatchFormat",
			},
			{
				data: {
					name: "ASYNC_BAR4",
					formats: "snake_case",
					type: "Function",
				},
				messageId: "doesNotMatchFormat",
			},
		],
	},
	{
		code: `
        class foo extends bar {
          public someAttribute = 1;
          public override some_attribute_override = 1;
          // ❌ error
          public override someAttributeOverride = 1;
        }
      `,
		options: [
			{
				format: ["camelCase"],
				selector: "memberLike",
			},
			{
				format: ["snake_case"],
				modifiers: ["override"],
				selector: ["memberLike"],
			},
		],
		errors: [
			{
				data: {
					name: "someAttributeOverride",
					formats: "snake_case",
					type: "Class Property",
				},
				messageId: "doesNotMatchFormat",
			},
		],
	},
	{
		code: `
        class foo extends bar {
          public override some_method_override() {
            return 42;
          }
          // ❌ error
          public override someMethodOverride() {
            return 42;
          }
        }
      `,
		options: [
			{
				format: ["camelCase"],
				selector: "memberLike",
			},
			{
				format: ["snake_case"],
				modifiers: ["override"],
				selector: ["memberLike"],
			},
		],
		errors: [
			{
				data: {
					name: "someMethodOverride",
					formats: "snake_case",
					type: "Class Method",
				},
				messageId: "doesNotMatchFormat",
			},
		],
	},
	{
		code: `
        class foo extends bar {
          public get someGetter(): string;
          public override get some_getter_override(): string;
          // ❌ error
          public override get someGetterOverride(): string;
          public set someSetter(val: string);
          public override set some_setter_override(val: string);
          // ❌ error
          public override set someSetterOverride(val: string);
        }
      `,
		options: [
			{
				format: ["camelCase"],
				selector: "memberLike",
			},
			{
				format: ["snake_case"],
				modifiers: ["override"],
				selector: ["memberLike"],
			},
		],
		errors: [
			{
				data: {
					name: "someGetterOverride",
					formats: "snake_case",
					type: "Classic Accessor",
				},
				messageId: "doesNotMatchFormat",
			},
			{
				data: {
					name: "someSetterOverride",
					formats: "snake_case",
					type: "Classic Accessor",
				},
				messageId: "doesNotMatchFormat",
			},
		],
	},
	{
		code: `
        class foo {
          private firstPrivateField = 1;
          // ❌ error
          private first_private_field = 1;
          // ❌ error
          #secondPrivateField = 1;
          #second_private_field = 1;
        }
      `,
		options: [
			{
				format: ["camelCase"],
				selector: "memberLike",
			},
			{
				format: ["snake_case"],
				modifiers: ["#private"],
				selector: ["memberLike"],
			},
		],
		errors: [
			{
				data: {
					name: "first_private_field",
					formats: "camelCase",
					type: "Class Property",
				},
				messageId: "doesNotMatchFormat",
			},
			{
				data: {
					name: "secondPrivateField",
					formats: "snake_case",
					type: "Class Property",
				},
				messageId: "doesNotMatchFormat",
			},
		],
	},
	{
		code: `
        class foo {
          private firstPrivateMethod() {}
          // ❌ error
          private first_private_method() {}
          // ❌ error
          #secondPrivateMethod() {}
          #second_private_method() {}
        }
      `,
		options: [
			{
				format: ["camelCase"],
				selector: "memberLike",
			},
			{
				format: ["snake_case"],
				modifiers: ["#private"],
				selector: ["memberLike"],
			},
		],
		errors: [
			{
				data: {
					name: "first_private_method",
					formats: "camelCase",
					type: "Class Method",
				},
				messageId: "doesNotMatchFormat",
			},
			{
				data: {
					name: "secondPrivateMethod",
					formats: "snake_case",
					type: "Class Method",
				},
				messageId: "doesNotMatchFormat",
			},
		],
	},
	{
		code: "import * as fooBar from 'foo_bar';",
		options: [
			{
				format: ["camelCase"],
				selector: ["import"],
			},
			{
				format: ["PascalCase"],
				modifiers: ["namespace"],
				selector: ["import"],
			},
		],
		errors: [
			{
				data: {
					name: "fooBar",
					formats: "PascalCase",
					type: "Import",
				},
				messageId: "doesNotMatchFormat",
			},
		],
	},
	{
		code: "import FooBar from 'foo_bar';",
		options: [
			{
				format: ["camelCase"],
				selector: ["import"],
			},
			{
				format: ["PascalCase"],
				modifiers: ["namespace"],
				selector: ["import"],
			},
		],
		errors: [
			{
				data: {
					name: "FooBar",
					formats: "camelCase",
					type: "Import",
				},
				messageId: "doesNotMatchFormat",
			},
		],
	},
	{
		code: "import { default as foo_bar } from 'foo_bar';",
		options: [
			{
				format: ["camelCase"],
				selector: ["import"],
			},
			{
				format: ["PascalCase"],
				modifiers: ["namespace"],
				selector: ["import"],
			},
		],
		errors: [
			{
				data: {
					name: "foo_bar",
					formats: "camelCase",
					type: "Import",
				},
				messageId: "doesNotMatchFormat",
			},
		],
	},
	{
		code: "import { \"🍎\" as foo } from 'foo_bar';",
		options: [
			{
				format: ["PascalCase"],
				selector: ["import"],
			},
		],
		errors: [
			{
				data: {
					name: "foo",
					formats: "PascalCase",
					type: "Import",
				},
				messageId: "doesNotMatchFormat",
			},
		],
	},
	{
		code: `
        const colors = { RED: 'red', BLUE: 'blue' } as const;
        const statusCodes = { OK: 200, NOT_FOUND: 404 } as const;
      `,
		options: [
			{
				format: ["UPPER_CASE"],
				selector: "objectStyleEnum",
			},
		],
		errors: [
			{
				data: {
					name: "colors",
					formats: "UPPER_CASE",
					type: "Object Style Enum",
				},
				messageId: "doesNotMatchFormat",
			},
			{
				data: {
					name: "statusCodes",
					formats: "UPPER_CASE",
					type: "Object Style Enum",
				},
				messageId: "doesNotMatchFormat",
			},
		],
	},
	{
		code: `
        const colors = { RED: 'red', BLUE: 'blue' } as const;
      `,
		options: [
			{
				format: ["UPPER_CASE"],
				selector: "objectStyleEnum",
			},
		],
		errors: [
			{
				data: {
					name: "colors",
					formats: "UPPER_CASE",
					type: "Object Style Enum",
				},
				messageId: "doesNotMatchFormat",
			},
		],
	},
	// objectStyleEnum: an annotated declaration is still classified as an
	// objectStyleEnum - only `satisfies` opts out, not a type annotation
	{
		code: "interface Options { exec: number } const config: Options = { exec: 1 } as const;",
		options: [
			{ format: ["UPPER_CASE"], selector: "objectStyleEnum" },
			{ format: ["camelCase"], selector: "variable" },
		],
		errors: [
			{
				data: {
					name: "config",
					formats: "UPPER_CASE",
					type: "Object Style Enum",
				},
				messageId: "doesNotMatchFormat",
			},
		],
	},
	// objectStyleEnum: keys are validated as objectStyleEnumMembers, which fall
	// back to the `enumMember` config - the message and reported type reflect
	// the split-off selector, and teach the `satisfies` escape
	{
		code: "const COLORS = { red: 'red' } as const;",
		options: [
			{ format: ["UPPER_CASE"], selector: "objectStyleEnum" },
			{ format: ["PascalCase"], selector: "enumMember" },
		],
		errors: [
			{
				message:
					"Object Style Enum Member name `red` must match one of the following formats: PascalCase If this is data conforming to an external shape, declare it with `satisfies` instead.",
				messageId: "doesNotMatchFormatForeignContract",
			},
		],
	},
	// objectStyleEnum: nested object values are ordinary objectLiteralProperty
	// names, not enum members - only the top-level `Nested` key is affected
	{
		code: "const CONFIG = { nested: { red: 'red' } } as const;",
		options: [
			{ format: ["UPPER_CASE"], selector: "objectStyleEnum" },
			{ format: ["PascalCase"], selector: "enumMember" },
			{ format: ["camelCase"], selector: "objectLiteralProperty" },
		],
		errors: [
			{
				data: {
					name: "nested",
					formats: "PascalCase",
					type: "Object Style Enum Member",
				},
				messageId: "doesNotMatchFormatForeignContract",
			},
		],
	},
	// objectStyleEnumMember: an explicit config wins over the `enumMember`
	// fallback for object-style enum keys
	{
		code: "const TIMINGS = { ChargeStartTime: 0.7 } as const;",
		options: [
			{ format: ["strictCamelCase"], selector: "objectStyleEnumMember" },
			{ format: ["StrictPascalCase"], selector: "enumMember" },
		],
		errors: [
			{
				data: {
					name: "ChargeStartTime",
					formats: "strictCamelCase",
					type: "Object Style Enum Member",
				},
				messageId: "doesNotMatchFormatForeignContract",
			},
		],
	},
	// objectStyleEnumMember: real enum members stay on `enumMember` - a loose
	// objectStyleEnumMember config doesn't reach them
	{
		code: "enum InvalidState { idle }",
		options: [
			{ format: ["strictCamelCase"], selector: "objectStyleEnumMember" },
			{ format: ["StrictPascalCase"], selector: "enumMember" },
		],
		errors: [
			{
				data: {
					name: "idle",
					formats: "StrictPascalCase",
					type: "Enum Member",
				},
				messageId: "doesNotMatchFormat",
			},
		],
	},
	// objectStyleEnumMember: the `enumMember` fallback still reports, so
	// pre-existing configs keep catching object-style enum keys
	{
		code: "const Status = { ready: 'ready' } as const;",
		options: [{ format: ["StrictPascalCase"], selector: "enumMember" }],
		errors: [
			{
				data: {
					name: "ready",
					formats: "StrictPascalCase",
					type: "Object Style Enum Member",
				},
				messageId: "doesNotMatchFormatForeignContract",
			},
		],
	},
	// @external: doesn't leak to sibling members - only the tagged property is
	// skipped
	{
		code: unindent`
			interface Config {
				/** @external */
				user_id: string;
				display_name: string;
			}
		`,
		options: [{ format: ["PascalCase"], selector: "typeProperty" }],
		errors: [
			{
				data: {
					name: "display_name",
					formats: "PascalCase",
					type: "Type Property",
				},
				messageId: "doesNotMatchFormat",
			},
		],
	},
	// @external: the declaration's own name is still validated
	{
		code: unindent`
			/**
			 * @external
			 */
			interface wireFormat {
				user_id: string;
			}
		`,
		options: [
			{ format: ["PascalCase"], selector: "interface" },
			{ format: ["PascalCase"], selector: "typeProperty" },
		],
		errors: [
			{
				data: {
					name: "wireFormat",
					formats: "PascalCase",
					type: "Interface",
				},
				messageId: "doesNotMatchFormat",
			},
		],
	},
	// @external: a plain (non-JSDoc) line comment doesn't count - only a
	// `/** ... */` block immediately preceding the declaration does
	{
		code: unindent`
			interface Config {
				// @external
				user_id: string;
			}
		`,
		options: [{ format: ["PascalCase"], selector: "typeProperty" }],
		errors: [
			{
				data: {
					name: "user_id",
					formats: "PascalCase",
					type: "Type Property",
				},
				messageId: "doesNotMatchFormat",
			},
		],
	},
	// @external: an unrelated JSDoc block without the tag doesn't skip
	// validation
	{
		code: unindent`
			/**
			 * Just a regular doc comment.
			 */
			interface Config {
				user_id: string;
			}
		`,
		options: [{ format: ["PascalCase"], selector: "typeProperty" }],
		errors: [
			{
				data: {
					name: "user_id",
					formats: "PascalCase",
					type: "Type Property",
				},
				messageId: "doesNotMatchFormat",
			},
		],
	},
	// Regular class methods should still fail naming validation
	{
		code: `
        class RegularClass {
          public ProcessData(data: string): string {
            return data;
          }

          private FormatMessage(msg: string): string {
            return msg.toLowerCase();
          }
        }
      `,
		options: [
			{
				format: ["strictCamelCase"],
				selector: ["function", "classMethod"],
			},
		],
		errors: [
			{
				messageId: "doesNotMatchFormat",
			},
			{
				messageId: "doesNotMatchFormat",
			},
		],
	},
	// Class implementing interface - only non-interface methods should fail
	{
		code: `
        interface IProcessor {
          ProcessData(data: string): string;
        }

        class DataProcessor implements IProcessor {
          public ProcessData(data: string): string {
            return this.FormatData(data);
          }

          // This method is NOT from interface - should fail
          private FormatData(data: string): string {
            return data.toLowerCase();
          }
        }
      `,
		options: [
			{
				format: ["strictCamelCase"],
				selector: ["function", "classMethod"],
			},
		],
		errors: [
			{
				messageId: "doesNotMatchFormat",
			},
		],
	},
	{
		// type reference (loose name-only) - PascalCase enforced; camelCase
		// rejected
		code: "type Entity<TData = unknown> = number & { readonly __type: TData }; declare function component<T = unknown>(): Entity<T>; const myComponent = component();",
		options: [
			{
				format: ["PascalCase"],
				modifiers: ["const"],
				selector: "variable",
				types: [{ name: "Entity" }],
			},
		],
		errors: [{ messageId: "doesNotMatchFormat" }],
	},
	{
		// type reference - snake_case rejected on Pair-typed const
		code: "type Pair<P = unknown, O = unknown> = { readonly __pred: P; readonly __obj: O }; declare function pair<P, O>(p: P, o: O): Pair<P, O>; const my_pair = pair(1, 2);",
		options: [
			{
				format: ["PascalCase"],
				modifiers: ["const"],
				selector: "variable",
				types: [{ name: "Pair" }],
			},
		],
		errors: [{ messageId: "doesNotMatchFormat" }],
	},
	{
		// type reference - any-cast must bypass the match and fall back to the
		// default rule
		code: "const NotEntity = 42 as any;",
		options: [
			{
				format: ["PascalCase"],
				modifiers: ["const"],
				selector: "variable",
				types: [{ name: "Entity" }],
			},
			{ format: ["camelCase"], selector: "variable" },
		],
		errors: [{ messageId: "doesNotMatchFormat" }],
	},
	{
		// type reference - union of two referenced types with snake_case
		// rejected under PascalCase
		code: "type Entity<TData = unknown> = { readonly __type: TData }; type Pair<P = unknown, O = unknown> = { readonly __pred: P; readonly __obj: O }; type Id<T = unknown> = Entity<T> | Pair<T, unknown>; declare function resolveId<T>(): Id<T>; const resolved_id = resolveId();",
		options: [
			{
				format: ["PascalCase"],
				modifiers: ["const"],
				selector: "variable",
				types: [{ name: "Entity" }, { name: "Pair" }],
			},
		],
		errors: [{ messageId: "doesNotMatchFormat" }],
	},
	{
		// type reference - `from` mismatch falls back to default rule
		// (declaration not in expected module)
		code: "type LocalEntity = { readonly __local: true }; declare function component(): LocalEntity; const MyComponent = component();",
		options: [
			{
				format: ["PascalCase"],
				modifiers: ["const"],
				selector: "variable",
				types: [{ name: "LocalEntity", from: "some-other-pkg" }],
			},
			{ format: ["camelCase"], selector: "variable" },
		],
		errors: [{ messageId: "doesNotMatchFormat" }],
	},
	{
		// returns matcher - camelCase rejected once the return type matches
		code: "type Node = { readonly __node: true }; declare function createProbe(): () => Node; const myProbe = createProbe();",
		options: [
			{
				format: ["PascalCase"],
				modifiers: ["const"],
				selector: "variable",
				types: [{ returns: { name: "Node" } }],
			},
		],
		errors: [{ messageId: "doesNotMatchFormat" }],
	},
	{
		// returns matcher - return type mismatch falls back to the default rule;
		// PascalCase then rejected by the camelCase fallback
		code: "declare function makeThing(): () => number; const MyThing = makeThing();",
		options: [
			{
				format: ["PascalCase"],
				modifiers: ["const"],
				selector: "variable",
				types: [{ returns: { name: "Node" } }],
			},
			{ format: ["camelCase"], selector: "variable" },
		],
		errors: [{ messageId: "doesNotMatchFormat" }],
	},
	{
		// returns matcher on typeMethod - non-matching method still held to the
		// base camelCase format
		code: "type Node = { readonly __node: true }; interface Api { GetCount(): number; }",
		options: [
			{
				format: ["PascalCase"],
				selector: "typeMethod",
				types: [{ returns: { name: "Node" } }],
			},
			{ format: ["camelCase"], selector: "typeMethod" },
		],
		errors: [{ messageId: "doesNotMatchFormat" }],
	},
	{
		// contextual type - no contextual type means the name is the author's
		// choice; property still validated
		code: "const x = { PascalProp: 1 };",
		options: dictatedNameOptions,
		errors: [{ messageId: "doesNotMatchFormatForeignContract" }],
	},
	{
		// contextual type - no contextual type, method
		code: "const x = { GetThing() { return 1; } };",
		options: dictatedNameOptions,
		errors: [{ messageId: "doesNotMatchFormatForeignContract" }],
	},
	{
		// contextual type - a string index signature does not dictate the
		// specific name
		code: "const x: Record<string, number> = { PascalProp: 1 };",
		options: dictatedNameOptions,
		errors: [{ messageId: "doesNotMatchFormatForeignContract" }],
	},
	{
		// contextual type - per-property granularity: declared member skipped,
		// index-signature-only member still validated. The literal already
		// carries a `satisfies` clause, so the hint would be noise - base
		// message
		code: "interface Config { Declared: number; [key: string]: number } const x = { Declared: 1, NotDeclared: 2 } satisfies Config;",
		options: dictatedNameOptions,
		errors: [
			{
				data: {
					name: "NotDeclared",
					formats: "camelCase",
					type: "Object Literal Property",
				},
				messageId: "doesNotMatchFormat",
			},
		],
	},
	{
		// contextual type - generic self-inference guard: `T` is inferred from
		// the literal itself, so the name is still the author's choice
		code: "declare function identity<T>(x: T): T; identity({ PascalProp: 1 });",
		options: dictatedNameOptions,
		errors: [{ messageId: "doesNotMatchFormatForeignContract" }],
	},
	{
		// contextual type - `as const` provides no contextual type. The key is
		// also a top-level objectStyleEnum member, so it's validated as an
		// objectStyleEnumMember (not an objectLiteralProperty) - here through
		// the `enumMember` fallback - and gets the ForeignContract message
		// variant
		code: "const x = { PascalProp: 1 } as const;",
		options: [...dictatedNameOptions, { format: ["camelCase"], selector: "enumMember" }],
		errors: [{ messageId: "doesNotMatchFormatForeignContract" }],
	},
	{
		// contextual type - contextual type without the property
		code: "const x: object = { PascalProp: 1 };",
		options: dictatedNameOptions,
		errors: [{ messageId: "doesNotMatchFormatForeignContract" }],
	},
	// foreign-contract hint - an object-literal method whose name no contextual
	// type dictates is teachable: `satisfies` is the fix when the shape is
	// externally owned. Shaped after a mock builder whose parameter type can't
	// infer `T` from the literal
	{
		code: "interface Players { GetPlayerByUserId(userId: number): undefined; } declare function fromPartial<T>(mock: Partial<Record<string, unknown>>): T; const players = fromPartial<Players>({ GetPlayerByUserId(userId: number) { return undefined; } });",
		options: [
			{
				format: ["strictCamelCase"],
				selector: ["objectLiteralMethod", "objectLiteralProperty"],
			},
		],
		errors: [
			{
				message:
					"Object Literal Method name `GetPlayerByUserId` must match one of the following formats: strictCamelCase If this is data conforming to an external shape, declare it with `satisfies` instead.",
				messageId: "doesNotMatchFormatForeignContract",
			},
		],
	},
	// foreign-contract hint - the same for a plain object-literal property
	{
		code: "const config = { ApiEndpoint: 'x' };",
		options: [{ format: ["strictCamelCase"], selector: "objectLiteralProperty" }],
		errors: [
			{
				message:
					"Object Literal Property name `ApiEndpoint` must match one of the following formats: strictCamelCase If this is data conforming to an external shape, declare it with `satisfies` instead.",
				messageId: "doesNotMatchFormatForeignContract",
			},
		],
	},
	// foreign-contract hint - author-owned declarations keep the base message;
	// only object-literal members can reach for `satisfies`
	{
		code: "class Foo { ApiEndpoint = 1; GetThing() { return 1; } }",
		options: [{ format: ["strictCamelCase"], selector: ["classProperty", "classMethod"] }],
		errors: [
			{
				data: {
					name: "ApiEndpoint",
					formats: "strictCamelCase",
					type: "Class Property",
				},
				messageId: "doesNotMatchFormat",
			},
			{
				data: {
					name: "GetThing",
					formats: "strictCamelCase",
					type: "Class Method",
				},
				messageId: "doesNotMatchFormat",
			},
		],
	},
	// foreign-contract hint - `as const satisfies` already declares
	// conformance, so a key that contract doesn't name keeps the base message
	// (the const assertion sits between the literal and its `satisfies` clause)
	{
		code: "interface Config { [key: string]: number } const x = { Known: 1 } as const satisfies Config;",
		options: dictatedNameOptions,
		errors: [{ messageId: "doesNotMatchFormat" }],
	},
	// foreign-contract hint - the objectStyleEnum *container* name is the
	// author's own choice, never a name an external shape dictates, so it keeps
	// the base message
	{
		code: "const PORTAL_TIMINGS = { closeTime: 3.5, openTime: 1.7 } as const;",
		options: [{ format: ["strictCamelCase"], selector: "objectStyleEnum" }],
		errors: [
			{
				message:
					"Object Style Enum name `PORTAL_TIMINGS` must match one of the following formats: strictCamelCase",
				messageId: "doesNotMatchFormat",
			},
		],
	},
	// foreign-contract hint - container and key split: only the key, whose name
	// an external shape could dictate, carries the hint
	{
		code: "const COLORS = { Red: 'red' } as const;",
		options: [
			{ format: ["strictCamelCase"], selector: "objectStyleEnum" },
			{ format: ["strictCamelCase"], selector: "objectStyleEnumMember" },
		],
		errors: [
			{
				data: {
					name: "COLORS",
					formats: "strictCamelCase",
					type: "Object Style Enum",
				},
				messageId: "doesNotMatchFormat",
			},
			{
				data: {
					name: "Red",
					formats: "strictCamelCase",
					type: "Object Style Enum Member",
				},
				messageId: "doesNotMatchFormatForeignContract",
			},
		],
	},
	{
		// allowedWords - unset, so the API spelling still reports
		code: "const targetCFrame = 1;",
		options: [{ format: ["strictCamelCase"], selector: "variable" }],
		errors: [{ messageId: "doesNotMatchFormat" }],
	},
	{
		// allowedWords - a word that is not in the name does not help
		code: "const targetCFrame = 1;",
		options: [{ allowedWords: ["UDim2"], format: ["strictCamelCase"], selector: "variable" }],
		errors: [{ messageId: "doesNotMatchFormat" }],
	},
	{
		// allowedWords - matching is case-sensitive
		code: "const targetCFRAME = 1;",
		options: [{ allowedWords: ["CFrame"], format: ["strictCamelCase"], selector: "variable" }],
		errors: [{ messageId: "doesNotMatchFormat" }],
	},
	{
		// allowedWords - a word cannot split an existing hump: `Frame` sits
		// behind the `C` of `CFrame`
		code: "const fooCFrame = 1;",
		options: [{ allowedWords: ["Frame"], format: ["strictCamelCase"], selector: "variable" }],
		errors: [{ messageId: "doesNotMatchFormat" }],
	},
	{
		// allowedWords - strictCamelCase still requires a lowercase first
		// character, so a name cannot open with the word
		code: "const CFrameGoal = 1;",
		options: [{ allowedWords: ["CFrame"], format: ["strictCamelCase"], selector: "variable" }],
		errors: [{ messageId: "doesNotMatchFormat" }],
	},
	{
		// allowedWords - strict formats only, so snake_case stays strict
		code: "const target_CFrame = 1;",
		options: [{ allowedWords: ["CFrame"], format: ["snake_case"], selector: "variable" }],
		errors: [{ messageId: "doesNotMatchFormat" }],
	},
	{
		// allowedWords - a failing trimmed name still reports against the trimmed
		// form
		code: "const getCFRAME = 1;",
		options: [
			{
				allowedWords: ["CFrame"],
				format: ["StrictPascalCase"],
				prefix: ["get"],
				selector: "variable",
			},
		],
		errors: [{ messageId: "doesNotMatchFormatTrimmed" }],
	},
	{
		// allowedWords - an empty list opts the selector out of the shared
		// settings list
		code: "const targetCFrame = 1;",
		options: [{ allowedWords: [], format: ["strictCamelCase"], selector: "variable" }],
		errors: [{ messageId: "doesNotMatchFormat" }],
		settings: { flawless: { namingConvention: { allowedWords: ["CFrame"] } } },
	},
	{
		// allowedWords - the lowercased first character is accepted at index 0
		// only, so a missing hump boundary mid-name still reports
		code: "const targetmotor6DPart = 1;",
		options: [{ allowedWords: ["Motor6D"], format: ["strictCamelCase"], selector: "variable" }],
		errors: [{ messageId: "doesNotMatchFormat" }],
	},
	{
		// allowedWords - a word still cannot split an existing hump: `Frame`
		// sits behind the `C` of `CFrame`
		code: "const targetCFrame = 1;",
		options: [{ allowedWords: ["Frame"], format: ["strictCamelCase"], selector: "variable" }],
		errors: [{ messageId: "doesNotMatchFormat" }],
	},
	// literal keys - one report per bad key, positioned on the literal
	{
		code: 'type Attributes = Record<"EmitCount", string>;',
		options: [{ format: ["strictCamelCase"], selector: "typeProperty" }],
		errors: [
			{
				column: 26,
				data: {
					name: "EmitCount",
					formats: "strictCamelCase",
					type: "Type Property",
				},
				endColumn: 37,
				line: 1,
				messageId: "doesNotMatchFormat",
			},
		],
	},
	// literal keys - every arm of an inline union is its own property name
	{
		code: 'type Attributes = Record<"EmitCount" | "EmitDelay" | "EmitRate", number>;',
		options: [{ format: ["strictCamelCase"], selector: "typeProperty" }],
		errors: [
			{
				data: { name: "EmitCount", formats: "strictCamelCase", type: "Type Property" },
				messageId: "doesNotMatchFormat",
			},
			{
				data: { name: "EmitDelay", formats: "strictCamelCase", type: "Type Property" },
				messageId: "doesNotMatchFormat",
			},
			{
				data: { name: "EmitRate", formats: "strictCamelCase", type: "Type Property" },
				messageId: "doesNotMatchFormat",
			},
		],
	},
	// literal keys - wrapping the `Record` in utility types doesn't hide it
	{
		code: 'type Attributes = Readonly<Partial<Record<"EmitCount", number>>>;',
		options: [{ format: ["strictCamelCase"], selector: "typeProperty" }],
		errors: [
			{
				data: { name: "EmitCount", formats: "strictCamelCase", type: "Type Property" },
				messageId: "doesNotMatchFormat",
			},
		],
	},
	// literal keys - a `Readonly<...>` wrapper makes the named properties
	// readonly, so a readonly-only config claims them
	{
		code: 'type Attributes = Readonly<Record<"EmitCount", number>>;',
		options: [
			{ format: ["strictCamelCase"], modifiers: ["readonly"], selector: "typeProperty" },
		],
		errors: [
			{
				data: { name: "EmitCount", formats: "strictCamelCase", type: "Type Property" },
				messageId: "doesNotMatchFormat",
			},
		],
	},
	// literal keys - a heritage clause is reached too
	{
		code: 'interface Attributes extends Readonly<Record<"DisplayName", string>> {}',
		options: [{ format: ["strictCamelCase"], selector: "typeProperty" }],
		errors: [
			{
				data: { name: "DisplayName", formats: "strictCamelCase", type: "Type Property" },
				messageId: "doesNotMatchFormat",
			},
		],
	},
	// literal keys - mapped types are the next bypass after `Record`
	{
		code: 'type Attributes = { [K in "EmitCount"]?: number };',
		options: [{ format: ["strictCamelCase"], selector: "typeProperty" }],
		errors: [
			{
				data: { name: "EmitCount", formats: "strictCamelCase", type: "Type Property" },
				messageId: "doesNotMatchFormat",
			},
		],
	},
	// literal keys - an `as` clause is what names the resulting property, so it
	// is the literal that gets checked
	{
		code: 'type Attributes = { [K in "emitCount" as "EmitCount"]: number };',
		options: [{ format: ["strictCamelCase"], selector: "typeProperty" }],
		errors: [
			{
				data: { name: "EmitCount", formats: "strictCamelCase", type: "Type Property" },
				messageId: "doesNotMatchFormat",
			},
		],
	},
	// literal keys - `types` reads the type of the named property, so a
	// string-typed config claims a key whose value type is `string`
	{
		code: 'type Attributes = Record<"emitCount", string>;',
		options: [
			{ format: ["UPPER_CASE"], selector: "typeProperty", types: ["string"] },
			{ format: ["strictCamelCase"], selector: "typeProperty" },
		],
		errors: [
			{
				data: { name: "emitCount", formats: "UPPER_CASE", type: "Type Property" },
				messageId: "doesNotMatchFormat",
			},
		],
	},
	// literal keys - `@external` doesn't leak past the declaration it tags
	{
		code: unindent`
			/**
			 * @external
			 */
			type Attributes = Record<"EmitCount", number>;
			type Other = Record<"EmitDelay", number>;
		`,
		options: [{ format: ["strictCamelCase"], selector: "typeProperty" }],
		errors: [
			{
				data: { name: "EmitDelay", formats: "strictCamelCase", type: "Type Property" },
				messageId: "doesNotMatchFormat",
			},
		],
	},
];

run({
	name: RULE_NAME,
	invalid,
	rule: namingConvention,
	valid,
});

/**
 * Options that make a lower-case variable report only when its type matches
 * the given primitive, so "invalid" means the `types` selector matched.
 *
 * @param type - The primitive type modifier under test.
 * @returns The rule options.
 */
function primitiveTypeOptions(type: "boolean" | "number" | "string"): Options {
	return [{ format: ["UPPER_CASE"], selector: "variable", types: [type] }];
}

const unusedOnlyOptions: Options = [
	{ format: ["UPPER_CASE"], modifiers: ["unused"], selector: "variable" },
];

run({
	name: `${RULE_NAME}/primitive-types-and-unused`,
	invalid: [
		{
			code: "const unusedValue = 1;",
			options: unusedOnlyOptions,
			errors: [{ messageId: "doesNotMatchFormat" }],
		},
		...[
			'const a = "x";',

			// oxlint-disable-next-line no-template-curly-in-string -- Test input is a template literal type.
			'const b: `id-${string}` = "id-1";',
			'const c: Uppercase<string> = "X";',
			'type Id = string; const d: Id = "x";',
		].map((code) => {
			return {
				code,
				errors: [{ messageId: "doesNotMatchFormat" as const }],
				options: primitiveTypeOptions("string"),
			};
		}),
		...["const e: boolean = Math.random() > 0.5;", "const f = true;"].map((code) => {
			return {
				code,
				errors: [{ messageId: "doesNotMatchFormat" as const }],
				options: primitiveTypeOptions("boolean"),
			};
		}),
		{
			code: "const g: 1 | 2 = 1;",
			options: primitiveTypeOptions("number"),
			errors: [{ messageId: "doesNotMatchFormat" }],
		},
	],
	rule: namingConvention,
	valid: [
		{
			code: "const usedValue = 1; console.log(usedValue);",
			options: unusedOnlyOptions,
		},
		...[
			'enum S { A = "a" } const h = S.A;',
			'const i: string & { __brand: "x" } = "x" as never;',
			'const j = new String("x");',
			"function k<T extends string>(value: T) { const l = value; return l; }",
		].map((code) => ({ code, options: primitiveTypeOptions("string") })),
		{ code: "enum N { A } const m = N.A;", options: primitiveTypeOptions("number") },
		{ code: "const n = { flag: true };", options: primitiveTypeOptions("boolean") },
	],
});

// `from` positive matches (bare package + relative path) need a project whose
// module resolution can reach a real `/node_modules/<pkg>/` directory, so they
// run against the dedicated fixture at `fixtures/naming-convention/from-match`.
const fromMatchDirectory = path.resolve(
	__dirname,
	"../../../fixtures/naming-convention/from-match",
);
const fromMatchCase = path.join(fromMatchDirectory, "case.ts");
const fromMatchParserOptions = {
	ecmaVersion: "latest",
	project: path.join(fromMatchDirectory, "tsconfig.json"),
	sourceType: "module",
	tsconfigRootDir: fromMatchDirectory,
} as const;

run({
	name: `${RULE_NAME}/from-match`,
	invalid: [
		{
			filename: fromMatchCase,
			// camelCase const typed via `fake-pkg` Entity rejected under
			// PascalCase — proves the bare-package `from` substring against
			// `/node_modules/fake-pkg/` is active
			code: 'import { component } from "fake-pkg"; const myComponent = component();',
			options: [
				{
					format: ["PascalCase"],
					modifiers: ["const"],
					selector: "variable",
					types: [{ name: "Entity", from: "fake-pkg" }],
				},
			],
			errors: [{ messageId: "doesNotMatchFormat" }],
		},
		{
			filename: fromMatchCase,
			// module-only matcher (`from` without `name`): every type declared by
			// the package carries the format, so a camelCase const typed by
			// `fake-pkg` Widget reports
			code: 'import { widget } from "fake-pkg"; const myWidget = widget();',
			options: [
				{
					format: ["PascalCase"],
					modifiers: ["const"],
					selector: "variable",
					types: [{ from: "fake-pkg" }],
				},
			],
			errors: [{ messageId: "doesNotMatchFormat" }],
		},
	],
	parserOptions: fromMatchParserOptions,
	rule: namingConvention,
	valid: [
		{
			filename: fromMatchCase,
			// `from` (bare package): PascalCase const typed via `fake-pkg`
			// Entity passes
			code: 'import { component } from "fake-pkg"; const Health = component();',
			options: [
				{
					format: ["PascalCase"],
					modifiers: ["const"],
					selector: "variable",
					types: [{ name: "Entity", from: "fake-pkg" }],
				},
			],
		},
		{
			filename: fromMatchCase,
			// `from` (relative path-form): PascalCase const typed via a
			// project-local type passes
			code: 'import { makeLocal } from "./src/shared/local-thing"; const LocalValue = makeLocal();',
			options: [
				{
					format: ["PascalCase"],
					modifiers: ["const"],
					selector: "variable",
					types: [{ name: "LocalThing", from: "./src/shared/local-thing" }],
				},
			],
		},
		{
			filename: fromMatchCase,
			// `from` mismatch (right name, wrong module): falls back to the
			// second clause; camelCase allowed
			code: 'import { component } from "fake-pkg"; const myComponent = component();',
			options: [
				{
					format: ["PascalCase"],
					modifiers: ["const"],
					selector: "variable",
					types: [{ name: "Entity", from: "some-other-pkg" }],
				},
				{ format: ["camelCase"], selector: "variable" },
			],
		},
		{
			filename: fromMatchCase,
			// module-only matcher (`from` without `name`): matches any type the
			// package declares, so both `Entity` and `Widget` values pass under
			// PascalCase without naming either type
			code: 'import { component, widget } from "fake-pkg"; const Health = component(); const Panel = widget();',
			options: [
				{
					format: ["PascalCase"],
					modifiers: ["const"],
					selector: "variable",
					types: [{ from: "fake-pkg" }],
				},
			],
		},
		{
			filename: fromMatchCase,
			// module-only matcher - a type declared elsewhere is not matched, so
			// the camelCase fallback applies
			code: 'import { makeLocal } from "./src/shared/local-thing"; const localValue = makeLocal();',
			options: [
				{
					format: ["PascalCase"],
					modifiers: ["const"],
					selector: "variable",
					types: [{ from: "fake-pkg" }],
				},
				{ format: ["camelCase"], selector: "variable" },
			],
		},
		{
			filename: fromMatchCase,
			// module-only matcher - union arms are matched individually, so a
			// `string | Widget` union does not match: the `string` arm has no
			// symbol declared by the package
			code: 'import { mixed } from "fake-pkg"; const mixedValue = mixed();',
			options: [
				{
					format: ["PascalCase"],
					modifiers: ["const"],
					selector: "variable",
					types: [{ from: "fake-pkg" }],
				},
				{ format: ["camelCase"], selector: "variable" },
			],
		},
		{
			filename: fromMatchCase,
			// module-only matcher nested inside `returns`: an anonymous function
			// type matches when its return type is declared by the package
			code: 'import type { Widget } from "fake-pkg"; const Factory = () => ({}) as Widget;',
			options: [
				{
					format: ["PascalCase"],
					modifiers: ["const"],
					selector: "variable",
					types: [{ returns: { from: "fake-pkg" } }],
				},
				{ format: ["camelCase"], selector: "variable" },
			],
		},
	],
});

// `typeArgumentOf` constrains a selector by *where the declaration sits*: inside
// the explicit type arguments of a call whose callee resolves to a configured
// function. Resolving the callee needs real module resolution, so these cases
// reuse the `from-match` fixture project, which ships
// `src/shared/with-attributes.ts` (default export `withAttributes`, named
// exports `withTags` and `withMetadata`).
const withAttributesModule = "./src/shared/with-attributes";

// The canonical config: attribute names inside a `withAttributes` type argument
// may be PascalCase, every other type property stays strictCamelCase.
const typeArgumentOfOptions: Options = [
	{
		format: ["strictCamelCase", "StrictPascalCase"],
		leadingUnderscore: "allowSingleOrDouble",
		selector: "typeProperty",
		typeArgumentOf: [{ name: "withAttributes", from: withAttributesModule }],
	},
	{ format: ["strictCamelCase"], selector: "typeProperty" },
];

run({
	name: `${RULE_NAME}/type-argument-of`,
	invalid: [
		{
			filename: fromMatchCase,
			// unrelated local function of the same name: `from` points at the
			// fixture module, so the local declaration does not match and the
			// property falls back to strictCamelCase
			code: unindent`
				function withAttributes<T extends object>(instance: object): T {
					return instance as T;
				}

				withAttributes<{ LogLevel: string }>({});
			`,
			options: typeArgumentOfOptions,
			errors: [
				{
					data: { name: "LogLevel", formats: "strictCamelCase", type: "Type Property" },
					messageId: "doesNotMatchFormat",
				},
			],
		},
		{
			filename: fromMatchCase,
			// the identical property outside the call still reports: only the
			// declaration inside the type argument is exempt
			code: unindent`
				import withAttributes from "./src/shared/with-attributes";

				withAttributes<{ LogLevel: string }>({});

				type Invalid = { LogLevel: string };
			`,
			options: typeArgumentOfOptions,
			errors: [
				{
					data: { name: "LogLevel", formats: "strictCamelCase", type: "Type Property" },
					messageId: "doesNotMatchFormat",
				},
			],
		},
		{
			filename: fromMatchCase,
			// wrong `from`: right callee name, wrong declaring module
			code: unindent`
				import withAttributes from "./src/shared/with-attributes";

				withAttributes<{ LogLevel: string }>({});
			`,
			options: [
				{
					format: ["StrictPascalCase"],
					selector: "typeProperty",
					typeArgumentOf: [{ name: "withAttributes", from: "./src/shared/local-thing" }],
				},
				{ format: ["strictCamelCase"], selector: "typeProperty" },
			],
			errors: [
				{
					data: { name: "LogLevel", formats: "strictCamelCase", type: "Type Property" },
					messageId: "doesNotMatchFormat",
				},
			],
		},
		{
			filename: fromMatchCase,
			// a type argument of a *different* call is not covered by the
			// configured callee
			code: unindent`
				import withAttributes, { withTags } from "./src/shared/with-attributes";

				withAttributes<{ LogLevel: string }>({});
				withTags<{ LogLevel: string }>({});
			`,
			options: typeArgumentOfOptions,
			errors: [
				{
					data: { name: "LogLevel", formats: "strictCamelCase", type: "Type Property" },
					messageId: "doesNotMatchFormat",
				},
			],
		},
		{
			filename: fromMatchCase,
			// type arguments of a *type reference* are not a call's type
			// arguments, so the constraint does not reach them
			code: unindent`
				import { type Attributes } from "./src/shared/with-attributes";

				type Wrapped = Attributes<{ LogLevel: string }>;
			`,
			options: [
				{
					format: ["StrictPascalCase"],
					selector: "typeProperty",
					typeArgumentOf: [{ from: withAttributesModule }],
				},
				{ format: ["strictCamelCase"], selector: "typeProperty" },
			],
			errors: [
				{
					data: { name: "LogLevel", formats: "strictCamelCase", type: "Type Property" },
					messageId: "doesNotMatchFormat",
				},
			],
		},
		{
			filename: fromMatchCase,
			// the documented end state: the attribute declaration passes, while
			// the same name written as a type alias member or an object literal
			// key still reports
			code: unindent`
				import withAttributes from "./src/shared/with-attributes";

				withAttributes<{ LogLevel: string }>({}).LogLevel;

				type Example = { LogLevel: string };
				const example = { LogLevel: "Debug" };
			`,
			options: [
				...typeArgumentOfOptions,
				{ format: ["strictCamelCase"], selector: "objectLiteralProperty" },
			],
			errors: [
				{
					data: { name: "LogLevel", formats: "strictCamelCase", type: "Type Property" },
					messageId: "doesNotMatchFormat",
				},
				{
					data: {
						name: "LogLevel",
						formats: "strictCamelCase",
						type: "Object Literal Property",
					},
					messageId: "doesNotMatchFormatForeignContract",
				},
			],
		},
	],
	parserOptions: fromMatchParserOptions,
	rule: namingConvention,
	valid: [
		{
			filename: fromMatchCase,
			// direct default import
			code: unindent`
				import withAttributes from "./src/shared/with-attributes";

				withAttributes<{ LogLevel: string }>({}).LogLevel;
			`,
			options: typeArgumentOfOptions,
		},
		{
			filename: fromMatchCase,
			// aliased default import - the callee is resolved through its
			// symbol, so the local name it is bound to does not matter
			code: unindent`
				import attributes from "./src/shared/with-attributes";

				attributes<{ LogLevel: string }>({});
			`,
			options: typeArgumentOfOptions,
		},
		{
			filename: fromMatchCase,
			// named import
			code: unindent`
				import { withTags } from "./src/shared/with-attributes";

				withTags<{ LogLevel: string }>({});
			`,
			options: [
				{
					format: ["StrictPascalCase"],
					selector: "typeProperty",
					typeArgumentOf: [{ name: "withTags", from: withAttributesModule }],
				},
				{ format: ["strictCamelCase"], selector: "typeProperty" },
			],
		},
		{
			filename: fromMatchCase,
			// aliased named import
			code: unindent`
				import { withTags as tagged } from "./src/shared/with-attributes";

				tagged<{ LogLevel: string }>({});
			`,
			options: [
				{
					format: ["StrictPascalCase"],
					selector: "typeProperty",
					typeArgumentOf: [{ name: "withTags", from: withAttributesModule }],
				},
				{ format: ["strictCamelCase"], selector: "typeProperty" },
			],
		},
		{
			filename: fromMatchCase,
			// nested type literals: the constraint holds anywhere inside the
			// call's explicit type arguments, at any depth
			code: unindent`
				import withAttributes from "./src/shared/with-attributes";

				withAttributes<{
					LogLevel: string;
					Telemetry: {
						SampleRate: number;
						Nested: { DeepValue: string };
					};
				}>({});
			`,
			options: typeArgumentOfOptions,
		},
		{
			filename: fromMatchCase,
			// several configured callees in one selector
			code: unindent`
				import withAttributes, { withMetadata } from "./src/shared/with-attributes";

				withAttributes<{ LogLevel: string }>({});
				withMetadata<{ BuildId: string }>({});
			`,
			options: [
				{
					format: ["StrictPascalCase"],
					selector: "typeProperty",
					typeArgumentOf: [
						{ name: "withAttributes", from: withAttributesModule },
						{ name: "withMetadata", from: withAttributesModule },
					],
				},
				{ format: ["strictCamelCase"], selector: "typeProperty" },
			],
		},
		{
			filename: fromMatchCase,
			// precedence: the constrained selector outranks an otherwise
			// equivalent unconstrained one even when it is declared *after* it
			code: unindent`
				import withAttributes from "./src/shared/with-attributes";

				withAttributes<{ LogLevel: string }>({});
			`,
			options: [
				{ format: ["strictCamelCase"], selector: "typeProperty" },
				{
					format: ["StrictPascalCase"],
					selector: "typeProperty",
					typeArgumentOf: [{ name: "withAttributes", from: withAttributesModule }],
				},
			],
		},
		{
			filename: fromMatchCase,
			// `new` expressions carry type arguments the same way calls do
			code: unindent`
				import { AttributeMap } from "./src/shared/with-attributes";

				new AttributeMap<{ LogLevel: string }>({ LogLevel: "Debug" });
			`,
			options: [
				{
					format: ["StrictPascalCase"],
					selector: "typeProperty",
					typeArgumentOf: [{ name: "AttributeMap", from: withAttributesModule }],
				},
				{ format: ["strictCamelCase"], selector: "typeProperty" },
			],
		},
		{
			filename: fromMatchCase,
			// a `Record` key inside the type argument declares a property just
			// as a type literal does, and is covered the same way
			code: unindent`
				import withAttributes from "./src/shared/with-attributes";

				withAttributes<Record<"LogLevel", string>>({});
			`,
			options: typeArgumentOfOptions,
		},
		{
			filename: fromMatchCase,
			// `from` on its own matches every callee the module declares
			code: unindent`
				import withAttributes, { withTags } from "./src/shared/with-attributes";

				withAttributes<{ LogLevel: string }>({});
				withTags<{ BuildId: string }>({});
			`,
			options: [
				{
					format: ["StrictPascalCase"],
					selector: "typeProperty",
					typeArgumentOf: [{ from: withAttributesModule }],
				},
				{ format: ["strictCamelCase"], selector: "typeProperty" },
			],
		},
	],
});

/**
 * Schema coverage: an unusable option is rejected at config load rather than
 * silently ignored. `Linter#verify` throws when rule options fail the schema,
 * so a config that throws is a rejected config. The parser is wired up
 * (without a `project`) so that an accepted config gets far enough to run the
 * rule.
 *
 * @param option - The rule option to validate.
 */
function verifyWithOptions(option: unknown): void {
	const linter = new TSESLint.Linter();
	const config: TSESLint.FlatConfig.Config = {
		languageOptions: { parser: tsParser },
		plugins: { flawless: { rules: { [RULE_NAME]: namingConvention } } },
		rules: { [`flawless/${RULE_NAME}`]: ["error", option] },
	};

	linter.verify("const example = 1;", config);
}

it.each([
	[
		"neither name nor from",
		{ format: ["camelCase"], selector: "typeProperty", typeArgumentOf: [{}] },
	],
	[
		"unknown property",
		{
			format: ["camelCase"],
			selector: "typeProperty",
			typeArgumentOf: [{ name: "withAttributes", returns: { name: "X" } }],
		},
	],
	[
		"not an array",
		{
			format: ["camelCase"],
			selector: "typeProperty",
			typeArgumentOf: { name: "withAttributes" },
		},
	],
	[
		"empty name",
		{ format: ["camelCase"], selector: "typeProperty", typeArgumentOf: [{ name: "" }] },
	],
])("rejects a `typeArgumentOf` config with %s", (_label, option) => {
	expect(() => {
		verifyWithOptions(option);
	}).toThrow();
});

it.each([
	["name only", [{ name: "withAttributes" }]],
	["from only", [{ from: "./src/shared/with-attributes" }]],
	["name and from", [{ name: "withAttributes", from: "./src/shared/with-attributes" }]],
])("accepts a `typeArgumentOf` config with %s", (_label, typeArgumentOf) => {
	expect(() => {
		verifyWithOptions({ format: ["camelCase"], selector: "typeProperty", typeArgumentOf });
	}).not.toThrow();
});

// `componentProp` constrains a selector to the members of types that React
// components take as props. Finding components needs React's types, so these
// cases run against the `component-prop` fixture project, which ships minimal
// stand-ins for `react` and `@rbxts/react`.
const componentPropertyDirectory = path.resolve(
	__dirname,
	"../../../fixtures/naming-convention/component-prop",
);
const componentPropertyCase = path.join(componentPropertyDirectory, "case.tsx");
const componentPropertySharedProps = path.join(componentPropertyDirectory, "src/shared-props.ts");

// Component-valued props are PascalCase, other props strictCamelCase, and any
// other member keeps the broad policy that also allows PascalCase.
const componentPropertyOptions: Options = [
	{
		componentProp: true,
		format: ["StrictPascalCase"],
		selector: ["typeProperty", "typeMethod"],
		types: [
			{ name: "ComponentType" },
			{ name: "FunctionComponent" },
			{ name: "ComponentClass" },
		],
	},
	{
		componentProp: true,
		format: ["strictCamelCase"],
		selector: ["typeProperty", "typeMethod"],
	},
	{
		format: ["strictCamelCase", "StrictPascalCase"],
		selector: ["typeProperty", "typeMethod"],
	},
];

function propertyError(
	name: string,
	formats = "strictCamelCase",
	type = "Type Property",
): Array<{ data: Record<string, string>; messageId: "doesNotMatchFormat" }> {
	return [{ data: { name, formats, type }, messageId: "doesNotMatchFormat" }];
}

/**
 * Adds the fixture file name and the shared options to a test case, unless the
 * case gives its own.
 *
 * @template T - The test case type.
 * @param testCase - A valid or invalid case of the `componentProp` suite.
 * @returns The test case with the defaults.
 */
function withComponentPropertyDefaults<T extends object>(testCase: T): T {
	return { filename: componentPropertyCase, options: componentPropertyOptions, ...testCase };
}

const panelProps = unindent`
	interface PanelProps {
		readonly Size: number;
		readonly Content: React.ComponentType;
		readonly onStateChange?: () => void;
	}
`;

/**
 * Appends the shared `PanelProps` interface. `unindent` drops interpolated
 * text, so the interface cannot be written inside the template.
 *
 * @param code - The test case code.
 * @returns The code followed by the interface.
 */
function withPanelProps(code: string): string {
	return `${code}

${panelProps}`;
}

const componentPropertyInvalid: Array<Exclude<InvalidTestCase, string>> = [
	{
		// typed function component parameter: `Size` is a prop and must be
		// camelCase, `Content` is component-valued and stays PascalCase
		code: withPanelProps(unindent`
			import * as React from "react";

			export function Panel(props: PanelProps): React.JSX.Element {
				return <div />;
			}
		`),
		errors: propertyError("Size"),
	},
	{
		// arrow component with an inferred JSX return type and a destructured
		// parameter
		code: withPanelProps(unindent`
			import * as React from "react";

			export const Panel = ({ Size }: PanelProps) => <div className={String(Size)} />;
		`),
		errors: propertyError("Size"),
	},
	{
		// a component declared through `React.FC`
		code: withPanelProps(unindent`
			import * as React from "react";

			export const Panel: React.FC<PanelProps> = () => <div />;
		`),
		errors: propertyError("Size"),
	},
	{
		// a component declared through `ComponentType`, behind a project alias
		code: withPanelProps(unindent`
			import type { ComponentType } from "react";
			import * as React from "react";

			type PanelComponent = ComponentType<PanelProps>;

			export const Panel: PanelComponent = () => <div />;
		`),
		errors: propertyError("Size"),
	},
	{
		// `memo` marks its argument as a component, so there is no return type
		// check
		code: withPanelProps(unindent`
			import * as React from "react";

			export const Panel = React.memo((props: PanelProps) => null);
		`),
		errors: propertyError("Size"),
	},
	{
		// `forwardRef` explicit type arguments: the props type is second
		code: withPanelProps(unindent`
			import { forwardRef } from "react";
			import * as React from "react";

			export default forwardRef<object, PanelProps>((props, ref) => <div />);
		`),
		errors: propertyError("Size"),
	},
	{
		// class component
		code: withPanelProps(unindent`
			import * as React from "react";

			export class Panel extends React.Component<PanelProps> {
				public render(): React.ReactNode {
					return <div />;
				}
			}
		`),
		errors: propertyError("Size"),
	},
	{
		// props through an alias, an intersection, an `extends` clause, and
		// `PropsWithChildren` all count
		code: unindent`
			import * as React from "react";

			interface LayoutProps {
				readonly Visible: boolean;
			}

			interface SizedProps extends LayoutProps {
				readonly Size: number;
			}

			type PanelProps = SizedProps & { readonly Title: string };

			export function Panel(props: React.PropsWithChildren<PanelProps>): React.JSX.Element {
				return <div />;
			}
		`,
		errors: [...propertyError("Visible"), ...propertyError("Size"), ...propertyError("Title")],
	},
	{
		// a component-valued prop must be PascalCase, also through an alias
		code: unindent`
			import * as React from "react";

			type Slot = React.ComponentType<{ readonly label: string }>;

			interface PanelProps {
				readonly header: Slot;
			}

			export function Panel(props: PanelProps): React.JSX.Element {
				return <div />;
			}
		`,
		errors: propertyError("header", "StrictPascalCase"),
	},
	{
		// a render callback returns JSX but is not a component, so it takes the
		// camelCase prop policy
		code: unindent`
			import * as React from "react";

			interface ListProps {
				readonly RenderItem: (index: number) => React.JSX.Element;
			}

			export function List(props: ListProps): React.JSX.Element {
				return <div />;
			}
		`,
		errors: propertyError("RenderItem", "strictCamelCase", "Type Method"),
	},
	{
		// `@rbxts/react` uses the same type names
		code: unindent`
			import * as React from "@rbxts/react";

			interface PanelProps {
				readonly Size: number;
				readonly Content: React.ComponentType;
			}

			export function Panel(props: PanelProps): React.ReactElement {
				return React.createElement("Frame");
			}

			export const Card: React.FC<{ readonly Title: string }> = () => undefined;
		`,
		errors: [...propertyError("Size"), ...propertyError("Title")],
	},
	{
		// a generic alias of a component type: `P` is bound to `PanelProps`
		code: withPanelProps(unindent`
			import * as React from "react";

			type View<P> = React.FC<P>;

			export const Panel: View<PanelProps> = () => <div />;
		`),
		errors: propertyError("Size"),
	},
	{
		// generic props aliases: the argument and the alias body are both props
		code: withPanelProps(unindent`
			import * as React from "react";

			type Identity<P> = P;

			type WithExtra<P> = Identity<P> & { readonly Extra: number };

			export function Panel(props: WithExtra<PanelProps>): React.JSX.Element {
				return <div />;
			}
		`),
		errors: [...propertyError("Extra"), ...propertyError("Size")],
	},
	{
		// renamed imports resolve to React's declarations
		code: withPanelProps(unindent`
			import type { FC as View } from "react";
			import { memo as remember } from "react";
			import * as React from "react";

			interface CardProps {
				readonly Title: string;
			}

			export const Panel: View<PanelProps> = () => <div />;

			export const Card = remember((props: CardProps) => null);
		`),
		errors: [...propertyError("Title"), ...propertyError("Size")],
	},
	{
		// the `react-x` `importSource` setting adds its package to React's
		code: unindent`
			import { memo } from "other-lib";

			interface Shape {
				readonly Width: number;
			}

			export const Measure = memo((shape: Shape) => shape.Width);
		`,
		errors: propertyError("Width"),
		settings: { "react-x": { importSource: "other-lib" } },
	},
	{
		// a `componentProp` selector outranks an unconstrained one, whatever
		// the declaration order
		code: unindent`
			import * as React from "react";

			interface PanelProps {
				readonly Size: number;
			}

			export function Panel(props: PanelProps): React.JSX.Element {
				return <div />;
			}
		`,
		errors: propertyError("Size"),
		options: [
			{ format: ["strictCamelCase", "StrictPascalCase"], selector: "typeProperty" },
			{ componentProp: true, format: ["strictCamelCase"], selector: "typeProperty" },
		],
	},
	{
		// props declared in a file without a component: `src/card.tsx` takes
		// `CardProps`, and `CardProps` inherits `BaseProps`
		code: unindent`
			export interface BaseProps {
				readonly Visible?: boolean;
			}

			export interface CardProps extends BaseProps {
				readonly Title: string;
			}

			export interface CardHookResult {
				readonly InputBegan?: () => void;
			}
		`,
		errors: [...propertyError("Visible"), ...propertyError("Title")],
		filename: componentPropertySharedProps,
	},
];

const componentPropertyValid: Array<Exclude<ValidTestCase, string>> = [
	{
		// the hook result from the issue: its fields are not props, so the
		// broad policy applies
		code: unindent`
			type OnInput = (input: unknown) => void;

			interface GuiInputEvents {
				readonly InputBegan?: OnInput;
				readonly InputChanged?: OnInput;
				readonly InputEnded?: OnInput;
			}

			interface GuiHoverStateResult {
				readonly guiEvents: GuiInputEvents;
				readonly isHovered: boolean;
			}

			export function useGuiHoverState(): GuiHoverStateResult {
				return { guiEvents: {}, isHovered: false };
			}
		`,
	},
	{
		// a `Props` suffix alone does not make a props type
		code: withPanelProps(unindent`
			import type * as React from "react";

			export function usePanel(props: PanelProps): number {
				return props.Size;
			}
		`),
	},
	{
		// correct props: camelCase, with PascalCase component-valued props, an
		// ordinary callback, and a render callback
		code: unindent`
			import * as React from "react";

			interface PanelProps {
				readonly size: number;
				readonly Content: React.ComponentType;
				readonly Footer?: React.FC<{ readonly note: string }>;
				readonly onStateChange?: () => void;
				readonly renderItem?: (index: number) => React.JSX.Element;
			}

			export function Panel(props: PanelProps): React.JSX.Element {
				return <div />;
			}
		`,
	},
	{
		// nested shapes are not props: `native`, event maps, and service bags
		// keep the broad policy
		code: unindent`
			import * as React from "react";

			interface GuiInputEvents {
				readonly InputBegan?: () => void;
			}

			interface Services {
				readonly DataStore: object;
			}

			interface PanelProps {
				readonly native: { readonly BackgroundColor3: number };
				readonly events: GuiInputEvents;
				readonly services: Services;
			}

			export function Panel(props: PanelProps): React.JSX.Element {
				return <div />;
			}
		`,
	},
	{
		// members picked from another shape keep that shape's names
		code: unindent`
			import * as React from "react";

			interface GuiInputEvents {
				readonly InputBegan?: () => void;
				readonly InputEnded?: () => void;
			}

			type PanelProps = Pick<GuiInputEvents, "InputBegan"> & { readonly size: number };

			export function Panel(props: PanelProps): React.JSX.Element {
				return <div />;
			}
		`,
	},
	{
		// a lowercase render function is not a component
		code: unindent`
			import * as React from "react";

			interface RowData {
				readonly Label: string;
			}

			export function renderRow(row: RowData): React.JSX.Element {
				return <div className={row.Label} />;
			}
		`,
	},
	{
		// a capitalized function that does not render is not a component
		code: unindent`
			interface VectorArgs {
				readonly X: number;
			}

			export function Vector(args: VectorArgs): number {
				return args.X;
			}
		`,
	},
	{
		// a local function named `memo` is not React's wrapper
		code: unindent`
			interface Shape {
				readonly Width: number;
			}

			function memo<T>(value: T): T {
				return value;
			}

			export const Measure = memo((shape: Shape) => shape.Width);
		`,
	},
	{
		// another library's `memo` is not React's wrapper
		code: unindent`
			import { memo } from "other-lib";

			interface Shape {
				readonly Width: number;
			}

			export const Measure = memo((shape: Shape) => shape.Width);
		`,
	},
	{
		// a project type named `ComponentType` is not React's
		code: unindent`
			interface ComponentType<P> {
				create(props: P): void;
			}

			interface FactoryInput {
				readonly Seed: number;
			}

			export const Factory: ComponentType<FactoryInput> = { create: () => undefined };
		`,
	},
	{
		// a project class named `Component` is not React's
		code: unindent`
			class Component<P> {
				public constructor(public readonly props: P) {}
			}

			interface StoreState {
				readonly Count: number;
			}

			export class Store extends Component<StoreState> {}
		`,
	},
	{
		// `Omit` takes members that another shape owns, like `Pick`: the
		// members of `BaseButtonProps` keep the broad policy
		code: unindent`
			import * as React from "react";

			interface BaseButtonProps {
				readonly Label: string;
				readonly OnClick: () => void;
			}

			interface ButtonProps extends Omit<BaseButtonProps, "OnClick"> {
				readonly size: number;
			}

			export function Button(props: ButtonProps): React.JSX.Element {
				return <div />;
			}
		`,
	},
	{
		// the cross-file hook result stays on the broad policy
		code: readFileSync(componentPropertySharedProps, "utf8"),
		filename: componentPropertySharedProps,
	},
];

run({
	name: `${RULE_NAME}/component-prop`,
	invalid: componentPropertyInvalid.map(withComponentPropertyDefaults),
	parserOptions: {
		ecmaVersion: "latest",
		project: path.join(componentPropertyDirectory, "tsconfig.json"),
		sourceType: "module",
		tsconfigRootDir: componentPropertyDirectory,
	},
	rule: namingConvention,
	valid: componentPropertyValid.map(withComponentPropertyDefaults),
});

it.each([
	["false", false],
	["a string", "yes"],
])("rejects a `componentProp` config set to %s", (_label, componentProperty) => {
	expect(() => {
		verifyWithOptions({
			componentProp: componentProperty,
			format: ["camelCase"],
			selector: "typeProperty",
		});
	}).toThrow();
});

it("rejects `componentProp` on a selector that cannot match it", () => {
	expect(() => {
		verifyWithOptions({ componentProp: true, format: ["camelCase"], selector: "parameter" });
	}).toThrow();
});

it("accepts a `componentProp` config set to true", () => {
	expect(() => {
		verifyWithOptions({ componentProp: true, format: ["camelCase"], selector: "typeProperty" });
	}).not.toThrow();
});

// ruleTester.run('naming-convention', rule, {
//   invalid: [

//   valid: [

// });
