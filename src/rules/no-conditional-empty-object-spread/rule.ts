import type { TSESLint, TSESTree } from "@typescript-eslint/utils";
import { AST_NODE_TYPES } from "@typescript-eslint/utils";
import { getParserServices } from "@typescript-eslint/utils/eslint-utils";

import type { Symbol as TsSymbol, Type, TypeChecker } from "typescript";
import { IndexKind, SymbolFlags, TypeFlags } from "typescript";

import type { FlawlessRuleContext, FlawlessRuleListener, FlawlessRuleModule } from "../../util.ts";
import { createFlawlessRule } from "../../util.ts";

export const RULE_NAME = "no-conditional-empty-object-spread";

const AVOID = "avoid";
const AVOID_WITH_PROPERTY = "avoidWithProperty";
const USE_DIRECT_PROPERTY = "useDirectProperty";

export type MessageIds = typeof AVOID | typeof AVOID_WITH_PROPERTY | typeof USE_DIRECT_PROPERTY;

type Options = [];

const OMISSION = "This conditional spread hides property omission behind an empty object.";

const messages = {
	[AVOID]: `${OMISSION} Build the object in separate statements and add the property only when present.`,
	[AVOID_WITH_PROPERTY]: `${OMISSION} Use a direct property \`{{key}}: cond ? value : undefined\`, or build the object in separate statements and add the property only when present.`,
	[USE_DIRECT_PROPERTY]:
		"Use the direct property `{{key}}`. The key is then present with the value `undefined`.",
};

interface ConditionalSpread {
	/** The object literal that holds the spread. */
	readonly object: TSESTree.ObjectExpression;
	/** The condition. */
	readonly test: TSESTree.Expression;
	/** The branch that is not empty, or an empty branch when both are empty. */
	readonly value: TSESTree.Expression;
	/** True when the value is used when the condition is true. */
	readonly whenTrue: boolean;
}

interface SingleProperty {
	readonly name: string;
	readonly property: TSESTree.Property;
}

function isEmptyBranch(node: TSESTree.Expression): boolean {
	return (
		(node.type === AST_NODE_TYPES.ObjectExpression && node.properties.length === 0) ||
		(node.type === AST_NODE_TYPES.Identifier && node.name === "undefined") ||
		(node.type === AST_NODE_TYPES.Literal && node.value === null)
	);
}

function getConditionalSpread(node: TSESTree.SpreadElement): ConditionalSpread | undefined {
	const object = node.parent;
	if (object.type !== AST_NODE_TYPES.ObjectExpression) {
		return undefined;
	}

	const { argument } = node;
	if (argument.type === AST_NODE_TYPES.LogicalExpression && argument.operator === "&&") {
		return { object, test: argument.left, value: argument.right, whenTrue: true };
	}

	if (argument.type !== AST_NODE_TYPES.ConditionalExpression) {
		return undefined;
	}

	const { alternate, consequent, test } = argument;
	if (isEmptyBranch(alternate)) {
		return { object, test, value: consequent, whenTrue: true };
	}

	if (isEmptyBranch(consequent)) {
		return { object, test, value: alternate, whenTrue: false };
	}

	return undefined;
}

function createOnce(context: FlawlessRuleContext<MessageIds, Options>): FlawlessRuleListener {
	return {
		SpreadElement(node): void {
			if (getConditionalSpread(node) !== undefined) {
				context.report({ messageId: AVOID, node });
			}
		},
	};
}

function getKeyName(node: TSESTree.Property["key"]): string | undefined {
	if (node.type === AST_NODE_TYPES.Identifier) {
		return node.name;
	}

	if (node.type === AST_NODE_TYPES.Literal && typeof node.value === "string") {
		return node.value;
	}

	return undefined;
}

/**
 * Gets the one plain key of an object literal branch.
 *
 * @param node - The branch that is not empty.
 * @returns The property and its key name, or `undefined`.
 */
function getSingleProperty(node: TSESTree.Expression): SingleProperty | undefined {
	if (node.type !== AST_NODE_TYPES.ObjectExpression || node.properties.length !== 1) {
		return undefined;
	}

	const [property] = node.properties;
	if (
		property?.type !== AST_NODE_TYPES.Property ||
		property.computed ||
		property.method ||
		property.kind !== "init"
	) {
		return undefined;
	}

	// `{ __proto__: value }` sets the prototype, not an own property.
	const name = getKeyName(property.key);
	return name === undefined || name === "__proto__" ? undefined : { name, property };
}

function hasKey(object: TSESTree.ObjectExpression, name: string): boolean {
	return object.properties.some((property) => {
		return (
			property.type === AST_NODE_TYPES.Property &&
			(!property.computed || property.key.type === AST_NODE_TYPES.Literal) &&
			getKeyName(property.key) === name
		);
	});
}

function isAnyOrUnknown(type: Type): boolean {
	return (type.flags & (TypeFlags.Any | TypeFlags.Unknown)) !== 0;
}

function acceptsUndefined(
	checker: TypeChecker,
	type: Type,
	property: TsSymbol | undefined,
	exactOptionalPropertyTypes: boolean,
): boolean {
	if (isAnyOrUnknown(type)) {
		return true;
	}

	const undefinedType = checker.getUndefinedType();
	if (!exactOptionalPropertyTypes) {
		return (
			((property?.flags ?? 0) & SymbolFlags.Optional) !== 0 ||
			checker.isTypeAssignableTo(undefinedType, type)
		);
	}

	// Compare by identity: an optional property's internal "missing" type
	// prints as `undefined` and is assignable from it, but is not the same.
	return type === undefinedType || (type.isUnion() && type.types.includes(undefinedType));
}

// Union members that have no properties but are not objects.
const NOT_OBJECT = TypeFlags.Never | TypeFlags.Null | TypeFlags.Undefined | TypeFlags.Void;

function memberAcceptsKey(
	checker: TypeChecker,
	member: Type,
	name: string,
	exactOptionalPropertyTypes: boolean,
): boolean {
	if ((member.flags & NOT_OBJECT) !== 0) {
		return false;
	}

	const apparent = checker.getApparentType(member);
	if (isAnyOrUnknown(apparent)) {
		return true;
	}

	const property = checker.getPropertyOfType(apparent, name);
	if (property !== undefined) {
		return acceptsUndefined(
			checker,
			checker.getTypeOfSymbol(property),
			property,
			exactOptionalPropertyTypes,
		);
	}

	const index = checker.getIndexInfoOfType(apparent, IndexKind.String);
	if (index !== undefined) {
		return acceptsUndefined(checker, index.type, undefined, exactOptionalPropertyTypes);
	}

	return checker.getPropertiesOfType(apparent).length === 0;
}

// A test or value of one of these types needs parentheses in the suggestion.
const LOW_PRECEDENCE: ReadonlySet<AST_NODE_TYPES> = new Set([
	AST_NODE_TYPES.ArrowFunctionExpression,
	AST_NODE_TYPES.AssignmentExpression,
	AST_NODE_TYPES.ConditionalExpression,
	AST_NODE_TYPES.SequenceExpression,
	AST_NODE_TYPES.YieldExpression,
]);

function wrapTest(sourceCode: Readonly<TSESLint.SourceCode>, test: TSESTree.Expression): string {
	const text = sourceCode.getText(test);
	return LOW_PRECEDENCE.has(test.type) ? `(${text})` : text;
}

function wrapValue(sourceCode: Readonly<TSESLint.SourceCode>, value: TSESTree.Node): string {
	const text = sourceCode.getText(value);
	return value.type === AST_NODE_TYPES.SequenceExpression ? `(${text})` : text;
}

function isUndefinedIdentifier(node: TSESTree.Node): boolean {
	return node.type === AST_NODE_TYPES.Identifier && node.name === "undefined";
}

/**
 * Checks for `value !== undefined ? { key: value } : {}` or
 * `value === undefined ? {} : { key: value }`, where the suggestion can be
 * the plain property.
 *
 * @param test - The condition.
 * @param value - The property value.
 * @param whenTrue - True when the value is used when the condition is true.
 * @returns Whether the test only checks the value against `undefined`.
 */
function isUndefinedCheckOf(
	test: TSESTree.Expression,
	value: TSESTree.Node,
	whenTrue: boolean,
): boolean {
	if (
		test.type !== AST_NODE_TYPES.BinaryExpression ||
		test.operator !== (whenTrue ? "!==" : "===") ||
		value.type !== AST_NODE_TYPES.Identifier
	) {
		return false;
	}

	const checked = isUndefinedIdentifier(test.right) ? test.left : test.right;
	const other = checked === test.left ? test.right : test.left;
	return (
		isUndefinedIdentifier(other) &&
		checked.type === AST_NODE_TYPES.Identifier &&
		checked.name === value.name
	);
}

function create(
	context: Readonly<TSESLint.RuleContext<MessageIds, Options>>,
): TSESLint.RuleListener {
	const services = getParserServices(context);
	const checker = services.program.getTypeChecker();
	const exactOptionalPropertyTypes =
		services.program.getCompilerOptions().exactOptionalPropertyTypes === true;

	function isDirectPropertyValid(object: TSESTree.ObjectExpression, name: string): boolean {
		const contextual = checker.getContextualType(services.esTreeNodeToTSNodeMap.get(object));
		if (contextual === undefined) {
			return !exactOptionalPropertyTypes;
		}

		if (!contextual.isUnion()) {
			return memberAcceptsKey(checker, contextual, name, exactOptionalPropertyTypes);
		}

		const objects = contextual.types.filter((member) => (member.flags & NOT_OBJECT) === 0);
		const accepting = objects.filter((member) => {
			return memberAcceptsKey(checker, member, name, exactOptionalPropertyTypes);
		});
		if (accepting.length === 0 || accepting.length === objects.length) {
			return accepting.length > 0;
		}

		// Some members reject the key: keep only those the rest of the literal
		// can match, such as a discriminated union member with the same `kind`.
		const literal = checker.getTypeAtLocation(services.esTreeNodeToTSNodeMap.get(object));
		return accepting.some((member) => checker.isTypeAssignableTo(literal, member));
	}

	return {
		SpreadElement(node): void {
			const spread = getConditionalSpread(node);
			if (spread === undefined) {
				return;
			}

			const onlyProperty = getSingleProperty(spread.value);
			if (onlyProperty === undefined) {
				context.report({ messageId: AVOID, node });
				return;
			}

			const { name, property } = onlyProperty;
			if (hasKey(spread.object, name) || !isDirectPropertyValid(spread.object, name)) {
				return;
			}

			const { sourceCode } = context;
			const key = sourceCode.getText(property.key);
			const value = wrapValue(sourceCode, property.value);
			const test = wrapTest(sourceCode, spread.test);
			const branches = spread.whenTrue ? `${value} : undefined` : `undefined : ${value}`;

			context.report({
				data: { key },
				messageId: AVOID_WITH_PROPERTY,
				node,
				suggest: [
					{
						data: { key },
						fix: (fixer) => {
							if (!isUndefinedCheckOf(spread.test, property.value, spread.whenTrue)) {
								return fixer.replaceText(node, `${key}: ${test} ? ${branches}`);
							}

							return fixer.replaceText(
								node,
								property.shorthand ? key : `${key}: ${value}`,
							);
						},
						messageId: USE_DIRECT_PROPERTY,
					},
				],
			});
		},
	};
}

export const noConditionalEmptyObjectSpread: FlawlessRuleModule<Options, MessageIds> =
	createFlawlessRule<Options, MessageIds>({
		name: RULE_NAME,
		create,
		createOnce,
		meta: {
			docs: {
				description: "Disallow conditional empty-object spreads",
				recommended: false,
				requiresTypeChecking: true,
			},
			hasSuggestions: true,
			languages: ["js/js"],
			messages,
			schema: [],
			type: "suggestion",
		},
	});
