import { AST_NODE_TYPES, ASTUtils, TSESLint } from "@typescript-eslint/utils";
import type { TSESTree } from "@typescript-eslint/utils";

import path from "node:path";

import type { FlawlessRuleContext, FlawlessRuleListener, FlawlessRuleModule } from "../../util.ts";
import { createFlawlessRule } from "../../util.ts";

export const RULE_NAME = "filename-match-default-export";

const MESSAGE_ID = "renameFile";

export type MessageIds = typeof MESSAGE_ID;

export type Options = [];

const INDEX_DECLARATION_FILE = /^index\.d\.[cm]?ts$/;

const messages = {
	[MESSAGE_ID]: 'Rename this file to "{{exported}}"',
};

/**
 * Gets the name of a default export when it is a named class or function, or
 * an identifier with exactly one class, function or `const` definition.
 *
 * @param node - The top-level default export.
 * @param scope - The scope of the default export.
 * @returns The exported name, or `undefined` when the export has no such name.
 */
function getExportedName(
	{ declaration }: TSESTree.ExportDefaultDeclaration,
	scope: TSESLint.Scope.Scope,
): string | undefined {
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

	const variable = ASTUtils.findVariable(scope, declaration);
	if (variable?.defs.length !== 1) {
		return undefined;
	}

	const definition = variable.defs[0];
	if (definition === undefined) {
		return undefined;
	}

	const isNamedDefinition =
		definition.type === TSESLint.Scope.DefinitionType.ClassName ||
		definition.type === TSESLint.Scope.DefinitionType.FunctionName ||
		(definition.type === TSESLint.Scope.DefinitionType.Variable &&
			definition.parent.kind === "const");

	return isNamedDefinition ? declaration.name : undefined;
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
	return {
		Program: (program): void => {
			let defaultExport: TSESTree.ExportDefaultDeclaration | undefined;
			for (const statement of program.body) {
				if (
					statement.type === AST_NODE_TYPES.ExportAllDeclaration ||
					statement.type === AST_NODE_TYPES.ExportNamedDeclaration
				) {
					return;
				}

				if (statement.type === AST_NODE_TYPES.ExportDefaultDeclaration) {
					defaultExport = statement;
				}
			}

			if (defaultExport === undefined) {
				return;
			}

			const fileName = context.filename;
			if (
				path.parse(fileName).name === "index" ||
				INDEX_DECLARATION_FILE.test(path.basename(fileName))
			) {
				return;
			}

			const exported = getExportedName(
				defaultExport,
				context.sourceCode.getScope(defaultExport),
			);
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
