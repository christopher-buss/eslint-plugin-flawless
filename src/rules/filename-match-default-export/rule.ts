import { AST_NODE_TYPES, ASTUtils, TSESLint } from "@typescript-eslint/utils";
import type { TSESTree } from "@typescript-eslint/utils";

import path from "node:path";

import type { FlawlessRuleContext, FlawlessRuleListener, FlawlessRuleModule } from "../../util.ts";
import { createFlawlessRule } from "../../util.ts";

export const RULE_NAME = "filename-match-default-export";

const MESSAGE_ID = "renameFile";

export type MessageIds = typeof MESSAGE_ID;

export type Options = [];

const messages = {
	[MESSAGE_ID]: 'Rename this file to "{{exported}}"',
};

/**
 * Gets the name of a default export when it is a named class or function, or
 * an identifier with exactly one class, function or `const` definition.
 *
 * @param node - The top-level default export.
 * @param context - The rule context, for scope lookup.
 * @returns The exported name, or `undefined` when the export has no such name.
 */
function getExportedName(
	node: TSESTree.ExportDefaultDeclaration,
	context: FlawlessRuleContext<MessageIds, Options>,
): string | undefined {
	const { declaration } = node;
	if (
		declaration.type === AST_NODE_TYPES.ClassDeclaration ||
		declaration.type === AST_NODE_TYPES.FunctionDeclaration ||
		declaration.type === AST_NODE_TYPES.TSDeclareFunction
	) {
		return declaration.id?.name;
	}

	if (declaration.type !== AST_NODE_TYPES.Identifier) {
		return undefined;
	}

	const variable = ASTUtils.findVariable(context.sourceCode.getScope(node), declaration);
	if (variable?.defs.length !== 1) {
		return undefined;
	}

	const definition = variable.defs[0];
	if (definition === undefined) {
		return undefined;
	}

	const isCounted =
		definition.type === TSESLint.Scope.DefinitionType.ClassName ||
		definition.type === TSESLint.Scope.DefinitionType.FunctionName ||
		(definition.type === TSESLint.Scope.DefinitionType.Variable &&
			definition.parent.kind === "const");

	return isCounted ? declaration.name : undefined;
}

/**
 * Removes `_` and `-` and lowercases a name, so naming styles compare equal.
 *
 * @param name - The name to normalize.
 * @returns The normalized name.
 */
function normalize(name: string): string {
	return name.replaceAll(/[-_]/g, "").toLowerCase();
}

/**
 * Checks whether the exported name matches the file name, with the last
 * extension removed, or with one more extension removed.
 *
 * @param exported - The default export's name.
 * @param fileName - The file path.
 * @returns `true` when the names match.
 */
function matchesFileName(exported: string, fileName: string): boolean {
	const { name: stem } = path.parse(fileName);
	const { name: shorterStem } = path.parse(stem);
	const normalizedExport = normalize(exported);

	return [stem, shorterStem].some((candidate) => {
		return normalize(candidate.replaceAll(".", "")) === normalizedExport;
	});
}

/**
 * Reports a top-level default export whose name differs from the file name.
 * Exports inside a `TSModuleBlock` belong to another module, so the rule
 * ignores them.
 *
 * @param context - The rule context.
 * @returns The rule listener.
 */
function createOnce(context: FlawlessRuleContext<MessageIds, Options>): FlawlessRuleListener {
	let defaultExport: TSESTree.ExportDefaultDeclaration | undefined;
	let hasNamedExport = false;

	return {
		"before": () => {
			defaultExport = undefined;
			hasNamedExport = false;
		},
		"ExportAllDeclaration": (node): void => {
			if (node.parent.type === AST_NODE_TYPES.Program) {
				hasNamedExport = true;
			}
		},
		"ExportDefaultDeclaration": (node): void => {
			if (node.parent.type === AST_NODE_TYPES.Program) {
				defaultExport = node;
			}
		},
		"ExportNamedDeclaration": (node): void => {
			if (node.parent.type === AST_NODE_TYPES.Program) {
				hasNamedExport = true;
			}
		},
		"Program:exit": (): void => {
			if (defaultExport === undefined || hasNamedExport) {
				return;
			}

			const fileName = context.physicalFilename || context.filename;
			if (path.parse(fileName).name === "index") {
				return;
			}

			const exported = getExportedName(defaultExport, context);
			if (exported === undefined || matchesFileName(exported, fileName)) {
				return;
			}

			context.report({
				data: { exported },
				messageId: MESSAGE_ID,
				node: defaultExport,
			});
		},
	};
}

export const filenameMatchDefaultExport: FlawlessRuleModule<Options, MessageIds> =
	createFlawlessRule<Options, MessageIds>({
		name: RULE_NAME,
		createOnce,
		meta: {
			defaultOptions: [],
			docs: {
				description: "Require the name of the default export to match the file name",
				recommended: false,
				requiresTypeChecking: false,
			},
			hasSuggestions: false,
			messages,
			schema: [],
			type: "suggestion",
		},
	});
