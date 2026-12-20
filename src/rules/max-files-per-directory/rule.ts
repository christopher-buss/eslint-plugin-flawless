import type { JSONSchema } from "@typescript-eslint/utils";

import { readdirSync } from "node:fs";
import path from "node:path";

import type { FlawlessRuleContext, FlawlessRuleListener, FlawlessRuleModule } from "../../util.ts";
import { createFlawlessRule } from "../../util.ts";

export const RULE_NAME = "max-files-per-directory";

const MESSAGE_ID = "tooManyFiles";

export type MessageIds = typeof MESSAGE_ID;

export interface MaxFilesPerDirectoryOptions {
	/**
	 * The maximum number of counted source files one directory may hold
	 * directly.
	 */
	readonly max?: number;
}

export type Options = [MaxFilesPerDirectoryOptions?];

const DEFAULT_MAX = 7;

const messages = {
	[MESSAGE_ID]:
		"`{{directory}}` holds {{count}} source files directly (limit {{max}}), so its responsibilities are hard to see. Group them into subdirectories by responsibility.",
};

const schema: Array<JSONSchema.JSONSchema4> = [
	{
		additionalProperties: false,
		properties: {
			max: {
				description:
					"The maximum number of counted source files one directory may hold directly.",
				minimum: 1,
				type: "integer",
			},
		},
		type: "object",
	},
];

// Adapted from landmines (https://github.com/interfere-inc/landmines/blob/abe23a5898f9823eebf57d63a323a5af8883e69b/packages/landmines/src/rules/max-files-per-directory.ts,
// https://github.com/interfere-inc/landmines/blob/abe23a5898f9823eebf57d63a323a5af8883e69b/packages/landmines/src/lib/size-policy.ts).
// MIT License. Copyright (c) 2026 Interfere, Inc.
const SOURCE_EXTENSION = /\.[cm]?[jt]sx?$/u;
const DECLARATION_FILE = /\.d\.[cm]?ts$/u;
const TEST_NAME = /\.(?:spec|spec-d|test|test-d|e2e|test-utils|fixture)\.[cm]?[jt]sx?$/u;
const GENERATED_NAME = /(?:^|[.-])generated(?:[.-]|$)/u;
const TEST_DIRECTORIES = new Set(["__tests__", "e2e", "test", "tests"]);
const GENERATED_DIRECTORIES = new Set(["__generated__", "generated"]);

function isCountedName(name: string): boolean {
	return (
		SOURCE_EXTENSION.test(name) &&
		!DECLARATION_FILE.test(name) &&
		!TEST_NAME.test(name) &&
		!GENERATED_NAME.test(name)
	);
}

function isExcludedDirectory(segments: ReadonlyArray<string>): boolean {
	return segments.some(
		(segment) => TEST_DIRECTORIES.has(segment) || GENERATED_DIRECTORIES.has(segment),
	);
}

function createOnce(context: FlawlessRuleContext<MessageIds, Options>): FlawlessRuleListener {
	return {
		Program(): void {
			const filename = context.physicalFilename;
			const name = path.basename(filename);
			if (!isCountedName(name)) {
				return;
			}

			const directory = path.dirname(filename);
			const relativeDirectory = path.relative(context.cwd, directory);
			if (isExcludedDirectory(relativeDirectory.split(path.sep))) {
				return;
			}

			const siblings = readdirSync(directory, { withFileTypes: true })
				.filter((entry) => entry.isFile() && isCountedName(entry.name))
				.map((entry) => entry.name)
				.sort();
			const max = context.options[0]?.max ?? DEFAULT_MAX;
			if (siblings[0] !== name || siblings.length <= max) {
				return;
			}

			context.report({
				data: {
					count: siblings.length,
					directory: relativeDirectory.split(path.sep).join("/") || ".",
					max,
				},
				loc: { end: { column: 0, line: 1 }, start: { column: 0, line: 1 } },
				messageId: MESSAGE_ID,
			});
		},
	};
}

export const maxFilesPerDirectory: FlawlessRuleModule<Options, MessageIds> = createFlawlessRule<
	Options,
	MessageIds
>({
	name: RULE_NAME,
	createOnce,
	meta: {
		defaultOptions: [{ max: DEFAULT_MAX }],
		docs: {
			description: "Limit the source files that sit directly in one directory",
			recommended: false,
			requiresTypeChecking: false,
		},
		messages,
		schema,
		type: "suggestion",
	},
});
