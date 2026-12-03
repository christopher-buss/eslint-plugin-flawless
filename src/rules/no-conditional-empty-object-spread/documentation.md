# Disallow conditional empty-object spreads

📝 Disallow conditional empty-object spreads.

💡 This rule is manually fixable by
[editor suggestions](https://eslint.org/docs/latest/use/core-concepts#rule-suggestions).

💭 This rule requires
[type information](https://typescript-eslint.io/linting/typed-linting).

<!-- end auto-generated rule header -->
<!-- Do not manually modify this header. Run: `pnpm eslint-docs` -->

## Rule details

A conditional empty-object spread hides property omission behind an empty
object. This rule reports a spread in an object literal when its argument is:

- a conditional expression in which one branch is `{}`, `undefined`, or `null`
- a `&&` expression, such as `...(enabled && { timeout })`

## Two runtimes

The rule runs in ESLint and in oxlint, and it behaves differently in each.

- **ESLint** uses type information. The rule needs a typed program
  (`parserOptions.project` or `projectService`), and throws when it has none. It
  reports a spread only when a direct property `key: cond ? value : undefined`
  is valid for the contextual type of the object literal.
- **Oxlint** has no type information. The rule reports every spread that the
  detection above finds.

## `exactOptionalPropertyTypes`

With `exactOptionalPropertyTypes` on, `timeout?: number` does not accept
`undefined`. The spread is then the correct way to leave out the key, and the
ESLint rule does not report it:

```ts
interface Options {
	timeout?: number;
}

declare const timeout: number | undefined;

// Not reported: `{ timeout }` is a type error here.
const options: Options = { ...(timeout === undefined ? {} : { timeout }) };
```

The ESLint rule reports the spread when the property type accepts `undefined`
(`timeout?: number | undefined`, `timeout: number | undefined`, `any`,
`unknown`), or when the contextual type is `object`, `unknown`, or a string
index type that accepts `undefined`. For a union, it reports when one member
accepts the key and the rest of the literal can match that member. It does not
report when the literal has no contextual type, because the result then depends
on how other code uses the object.

With `exactOptionalPropertyTypes` off, every optional property accepts
`undefined`. The ESLint rule then reports an optional or `undefined`-accepting
property, and a literal with no contextual type.

The rule does not report a spread when the literal has a different property with
the same key. A spread with more than one key, a computed key, or a branch that
is not an object literal is reported with no suggestion. A `__proto__` key is
also reported with no suggestion, because a direct `__proto__` property sets the
prototype.

## Why there is no autofix

The ESLint rule gives a suggestion, not an autofix. The suggestion changes the
spread to a direct property, for example `timeout: cond ? timeout : undefined`.
When the condition is only `timeout === undefined` or `timeout !== undefined`,
the suggestion is the plain property `timeout`. That changes runtime behavior:
the key is then present with the value `undefined`. This changes `Object.keys`,
the `in` operator, and `Object.hasOwn`. It also changes a later merge such as
`{ ...defaults, ...options }`, where the `undefined` value replaces the default.
The type system cannot see this, so a person must accept the change.

## Examples

Examples of **incorrect** code for this rule:

```ts
// `timeout` is optional and accepts `undefined`.
type Options = Partial<{ timeout: number | undefined }>;

declare const timeout: number | undefined;

const options: Options = {
	...(timeout !== undefined ? { timeout } : {}),
};
```

Examples of **correct** code for this rule:

```ts
// `timeout` is optional and accepts `undefined`.
type Options = Partial<{ timeout: number | undefined }>;

declare const timeout: number | undefined;

const direct: Options = { timeout };

const separate: Options = {};
if (timeout !== undefined) {
	separate.timeout = timeout;
}
```

This rule has no options.

```json
{
	"flawless/no-conditional-empty-object-spread": "error"
}
```
