import parser from "@typescript-eslint/parser";
import { ESLintUtils, TSESLint } from "@typescript-eslint/utils";

import path from "node:path";
import { describe, expect, it } from "vitest";

import type { MessageIds, Options } from "./rule.ts";
import { noIgnoredReturn } from "./rule.ts";

const directory = path.resolve(__dirname, "../../../fixtures");

describe("no-ignored-return cost", () => {
	it("does not read the source files of the program", () => {
		expect.assertions(2);

		let reads = 0;
		const counted: TSESLint.RuleModule<MessageIds, Options> = {
			...noIgnoredReturn,
			create(context) {
				const { program } = ESLintUtils.getParserServices(context);
				const { getSourceFiles } = program;
				program.getSourceFiles = () => {
					reads += 1;
					return getSourceFiles();
				};

				return noIgnoredReturn.create(context);
			},
		};

		const linter = new TSESLint.Linter({ configType: "flat" });
		const messages = linter.verify(
			"declare const text: string; text.trim();",
			{
				files: ["**/*.ts"],
				languageOptions: {
					parser,
					parserOptions: {
						// With `CI` set, single-run inference parses the file on
						// disk, not the code above.
						disallowAutomaticSingleRunInference: true,
						project: path.join(directory, "tsconfig.json"),
						tsconfigRootDir: directory,
					},
				},
				plugins: { flawless: { rules: { counted } } },
				rules: { "flawless/counted": "error" },
			},
			path.join(directory, "file.ts"),
		);

		expect(messages.map(({ messageId }) => messageId)).toStrictEqual(["ignoredReturn"]);
		expect(reads).toBe(0);
	});
});
