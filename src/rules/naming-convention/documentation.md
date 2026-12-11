# Enforce naming conventions for everything across a codebase

📝 Enforce naming conventions for everything across a codebase.

💭 This rule requires
[type information](https://typescript-eslint.io/linting/typed-linting).

<!-- end auto-generated rule header -->
<!-- Do not manually modify this header. Run: `pnpm eslint-docs` -->

## Rule details

(Detailed explanation of what the rule does, why it exists in the context of
roblox-ts, and potential pitfalls it prevents.)

## Examples

Examples of **incorrect** code for this rule:

```js
// Code that violates the rule
function badExample() {
	// ...
}
```

Examples of **correct** code for this rule:

```js
// Code that adheres to the rule
function goodExample() {
	// ...
}
```

## Names dictated by a contextual type

`objectLiteralProperty` and `objectLiteralMethod` members are automatically
exempt from naming validation when the enclosing object literal has a contextual
type that declares the member. In that case the name is not the author's choice
— it is required by the declared type, which is itself validated at its
declaration site (via `typeProperty` / `typeMethod`). This is not configurable.

```ts
// Correct — names are required by UserInputService:
const userInputService = {
	GetPropertyChangedSignal() {
		return signal;
	},
	PreferredInput: options.preferred ?? Enum.PreferredInput.KeyboardAndMouse,
} satisfies Partial<UserInputService>;
```

The contextual type can come from `satisfies`, an `as` assertion, a variable /
parameter / return type annotation, a call-argument position, or an enclosing
literal (nested object literals inherit it).

Notes:

- Object literals **without** a contextual type are validated as before
  (including `as const` — a `const` assertion provides no contextual type; see
  `objectStyleEnum` below for how bare `as const` objects are validated
  instead).
- The contextual type must actually **declare** the member: `Record<string, T>`
  (a bare index signature) does not dictate any specific name and exempts
  nothing, while `Record<"ExactName", T>` does.
- Generic inference from the literal itself (e.g. `identity({ Name: 1 })` with
  `identity<T>(x: T): T`) does not exempt — the names still originate from the
  literal.
- Object-literal `get` / `set` accessors are validated as `classicAccessor` and
  are not exempted.
- Requires type information; without a TS program the rule behaves as before.

## Foreign contracts: renaming is never the fix

Some names aren't the author's to choose — they're dictated by a shape owned
elsewhere: a wire format, a third-party API, a TypeScript type the code has to
conform to. This rule treats every such case as a **declaration of a foreign
contract**, made explicit through a specific syntax:

- a contextual type for object literals (see above),
- `satisfies` for const data (`objectStyleEnum`, below),
- `@external` for type declarations (below).

Renaming the offending identifier, or reaching for `eslint-disable`, is never
the intended fix for these cases — declaring the contract is. The sections below
cover the escapes unique to this fork.

Violation messages append a pointer to the `satisfies` escape wherever the
offending name could be one an external shape dictates — that is, on the
_members_ of an object literal: `objectStyleEnumMember` keys and
`objectLiteralProperty` / `objectLiteralMethod` members. The hint is omitted
where `satisfies` has nothing left to offer: author-owned declarations
(variables, functions, classes, type members, and the `objectStyleEnum`
container binding itself — no foreign shape names a binding) never carry it, and
neither does a member of a literal that already has a `satisfies` clause — such
a member is outside the declared contract (an excess property, or one matched
only by an index signature), so a second clause wouldn't help. A member whose
name the contextual type _does_ declare never reports at all.

```ts
// Reported, with the hint: no contextual type dictates `GetPlayerByUserId`,
// because `fromPartial` can't infer its shape from this argument.
const players = fromPartial<Players>({
	GetPlayerByUserId(userId: number): Player | undefined {
		return cache.get(userId);
	},
});

// The fix the hint teaches — `satisfies` names the owner of the shape:
const players = fromPartial<Players>({
	GetPlayerByUserId(userId: number): Player | undefined {
		return cache.get(userId);
	},
} satisfies Partial<Players>);
```

### `objectStyleEnum`

A **bare** const-asserted object literal —

```ts
const Colors = { Blue: "blue", Red: "red" } as const;
```

— is treated as an `objectStyleEnum`: a common alternative to TypeScript's
`enum`. The container binding is validated by the `objectStyleEnum` selector,
and its **top-level keys** are validated as `objectStyleEnumMember` (not
`objectLiteralProperty`) — so a camelCase-keyed lookup table can't be "fixed" by
renaming the container to look like an enum; the keys still have to pass as enum
members. Keys of a _nested_ object value are ordinary `objectLiteralProperty`
names, since foreign formats don't nest inside a real enum's members.

A type annotation on the binding (`const x: T = {...} as const`) does **not**
opt out — it's still an `objectStyleEnum`. Only `satisfies` does, because
`satisfies` is this rule's designated foreign-contract escape: it declares that
the object conforms to an externally-owned type, so the fix for an awkward key
is to declare that conformance rather than rename:

```ts
// Before — objectStyleEnum, `exec`/`spawn` must pass as objectStyleEnumMembers:
const OPTIONS_ARG_POSITION = { exec: 1, spawn: 2 } as const;

// After — `satisfies` declares the foreign contract; the object is a plain
// `variable` and its properties are plain `objectLiteralProperty` members:
const OPTIONS_ARG_POSITION = { exec: 1, spawn: 2 } as const satisfies Record<string, 1 | 2>;
```

Violation messages for object-style enum _keys_ append a pointer to this escape,
as do those for ordinary object-literal members. A violation on the container
binding does not: that name is the author's own, so renaming it is the fix.

### `objectStyleEnumMember` selector

`objectStyleEnumMember` matches the top-level keys of a bare const-asserted
object; `enumMember` matches the members of a real TypeScript `enum`. The two
can be configured independently — useful in a codebase that uses real enums and
also uses `as const` for ordinary immutable data:

```ts
const namingConventionOptions = [
	{ format: ["UPPER_CASE"], selector: "objectStyleEnum" },
	{ format: ["strictCamelCase"], selector: "objectStyleEnumMember" },
	{ format: ["StrictPascalCase"], selector: "enumMember" },
];
```

```ts
// Correct — data object keys follow objectStyleEnumMember:
const LOVE_KICK_TIMINGS = { chargeStartTime: 0.7, duration: 4 } as const;

// Correct — real enum members follow enumMember:
enum UnitState {
	Idle,
	Attacking,
}

// Incorrect — enumMember requires StrictPascalCase:
enum InvalidState {
	idle,
}
```

When no `objectStyleEnumMember` config matches, object-style enum keys fall back
to the `enumMember` config, so an existing `enumMember` rule keeps governing
them. To exempt them instead, configure the selector with `format: null`:

```ts
const namingConventionOptions = [
	{ format: null, selector: "objectStyleEnumMember" },
	{ format: ["StrictPascalCase"], selector: "enumMember" },
];
```

The `satisfies` escape above is unaffected: a `satisfies`-wrapped object is not
an `objectStyleEnum`, so neither `objectStyleEnumMember` nor the `enumMember`
fallback reaches its keys. Keys named by the contextual type are skipped
entirely; keys the contextual type does not name (for example under a
`Record<string, T>` index signature) are validated as `objectLiteralProperty`.

### `constAsserted` modifier

The `variable` selector accepts a `constAsserted` modifier: true when the
variable's initializer is a const-asserted object expression, bare
(`{...} as const`) or `satisfies`-wrapped (`{...} as const satisfies T`). In
practice this targets the `satisfies`-wrapped form, since bare const assertions
are claimed by the `objectStyleEnum` validator first. Use it to pin a format on
const-asserted data objects specifically:

```ts
const namingConventionOptions = [
	{
		format: ["UPPER_CASE"],
		modifiers: ["constAsserted"],
		selector: "variable",
	},
	{ format: ["camelCase"], selector: "variable" },
];
```

### `@external` tag

A JSDoc `@external` tag skips naming validation for `typeProperty` /
`typeMethod` members whose name comes from a foreign wire format:

- On an `interface` or `type` alias declaration, it exempts **all** of that
  declaration's members, including members of type literals nested inside it
  (foreign formats nest).
- On a single property, it exempts just that member.

The type's own name is unaffected either way — it's still validated via
`typeLike`.

```ts
/**
 * @external
 */
interface WireFormat {
	get_name(): string;
	user_id: string;
}

interface Config {
	DisplayName: string;
	/** @external */
	user_id: string;
}
```

## String-literal property keys

`Record<"EmitCount", T>` declares the same property as
`interface X { EmitCount: T }`, but produces no property signature for the rule
to report on. Left unhandled, that made the rule trivial to bypass: the
interface form errors, and the mechanical rewrite to `Record` was silently
accepted.

String literals in key position are therefore validated as `typeProperty` — the
same selector, deliberately. A format set for interface properties means it for
these too, and a separate selector would default to unconfigured for everyone
who has already asked for one.

```ts
interface ParticleEmitterAttributes {
	readonly EmitCount?: AttributeValue; // reported
}

// Reported too — structurally the same declaration:
type ParticleEmitterAttributes = Readonly<Partial<Record<"EmitCount", AttributeValue>>>;
```

Covered:

- The **first** type argument of `Record<K, V>`, at any nesting depth
  (`Readonly<Partial<Record<"K", V>>>`), including inside an `extends` clause.
  Matched by name — an alias of the built-in is not recognized.
- A mapped type's constraint (`{ [K in "EmitCount"]?: T }`), or its `as` clause
  where it has one, since that is what names the resulting property.

Not covered — none of these is a name this rule owns:

- Value position: the literal in `Record<K, "PascalValue">` is a value.
- Named unions: `Record<EmitterKey, T>` holds no literal in key position, and
  its members are validated where they are declared.
- Index signatures: `Record<string, T>` names nothing.

From there the keys behave like any other `typeProperty`: `@external` on the
enclosing declaration exempts them, underscore and affix trimming applies, and
the `readonly` / `requiresQuotes` modifiers are set where they hold. `readonly`
holds when a `Readonly<...>` wrapper or a mapped-type `readonly` modifier makes
the named properties readonly. A selector's `types` matcher reads the type of
the **value** the key maps to, not the key literal's own (always string) type.

## Options

This rule is a fork of
[`@typescript-eslint/naming-convention`](https://typescript-eslint.io/rules/naming-convention)
and accepts the same selector-based options. The extensions unique to this fork
are documented below.

When an individual selector and a group selector both match a name, the
individual selector takes priority. For example, a `classMethod` entry with
`modifiers: ["override"]` and `format: null` exempts method overrides from a
`method` entry's format.

### `allowedWords`

`strictCamelCase` and `StrictPascalCase` reject two capitals in a row, which
puts them at odds with platform APIs that ship their own casing. On Roblox,
`new CFrame()` has to be stored in `targetCframe`, and the identifier stops
matching the type it holds.

`allowedWords` lists words that may keep their own casing inside a name. The
rest of the name is still checked normally:

```js
const namingConventionOptions = [
	{
		allowedWords: ["CFrame", "UDim2", "UDim", "TweenInfo"],
		format: ["strictCamelCase"],
		selector: "variable",
	},
];
```

```ts
const targetCFrame = new CFrame(); // ok
const targetCFrameValue = 0; // ok
const target_CFrame = 0; // still an error
```

Rather than repeat the list on every selector, declare it once in shared
settings. Selectors inherit it unless they declare their own `allowedWords`,
which **replaces** the shared list — so `allowedWords: []` opts a single
selector back out:

```js
export default [
	{
		settings: {
			flawless: {
				namingConvention: { allowedWords: ["CFrame", "UDim2", "UDim"] },
			},
		},
	},
];
```

Details worth knowing:

- Matching is literal and case-sensitive — `CFRAME` is not `CFrame`. The one
  exception is the **start of the name**, where the word also matches with its
  first character lowercased, because that is the spelling `strictCamelCase`
  asks for. With `Motor6D` allowed, `motor6DWeld` passes.
- A word only matches at a **hump boundary**: at the start of the name, or after
  a character that is not uppercase. A word can therefore never split an
  existing hump — `Frame` does not match inside `fooCFrame`, which stays an
  error. The lowercased first character is accepted at the start of the name
  only, so `targetmotor6DPart` is still an error.
- Where two words overlap, the longest one wins (`UDim2` over `UDim`).
- The word list applies to `strictCamelCase` and `StrictPascalCase` only. The
  other formats are unaffected, so it cannot loosen `snake_case` or
  `UPPER_CASE`.
- It runs after prefix / suffix / underscore trimming, on the same name the
  format check sees.
- `strictCamelCase` still requires a lowercase first character: `CFrameGoal` is
  an error for a variable. Write `cframeGoal` (or `cFrameGoal`) — both already
  pass without any configuration.

### `types`

Each entry in a selector's `types` array is one of:

- a built-in type modifier: `"array"`, `"boolean"`, `"function"`, `"number"`,
  `"string"` (matched against the widened TS type, as upstream), or
- a **type-reference matcher**: `{ from?: string, name?: string, returns?: … }`
  with at least one of `name` / `from` / `returns` present.

A type-reference matcher matches when the value's type resolves to a symbol
named `name` — checked against the type's `aliasSymbol` first, then its
`symbol`, recursing through union and intersection members. A union type
satisfies the selector when every arm matches at least one entry in `types` (not
necessarily the same one).

`returns` holds a nested type-reference matcher applied to call-signature return
types: the value's type matches when at least one of its call signatures returns
a type satisfying the nested matcher. This covers values whose type is an
_anonymous_ function type — there is no symbol name to match, but the return
type is a named reference. The canonical case is React components typed
`(props: P) => React.ReactNode`:

```ts
const componentNaming = [
	{
		format: ["StrictPascalCase"],
		selector: ["variable", "parameter"],
		types: [{ returns: { name: "ReactNode", from: "@rbxts/react" } }],
	},
];
```

When `name` and `returns` are both present, both must hold. Unlike upstream,
`types` is also accepted on the `function` and method (`classMethod`,
`objectLiteralMethod`, `typeMethod`, `method`) selectors, where the matched type
is the function's own type — combined with `returns` this lets e.g. interface
methods acting as component factories carry their own format.

`from` is optional. When supplied, the matched symbol's declaration must also
live in a file the specifier resolves to:

- **Bare package specifier** (e.g. `@rbxts/jecs`): substring match on
  `/node_modules/<from>/` against the declaration's source file path. Works for
  flat and pnpm-style layouts. Out of scope: Yarn PnP (no `node_modules` on
  disk), vendored packages outside `node_modules`, and `@types/*` ambient
  packages.
- **Path-form** (`.` / `/` / drive-letter prefix): compared against the
  normalized declaration path with `.d.ts` / `.ts` / `.tsx` stripped. Relative
  and POSIX-absolute specifiers match as a path suffix; Windows absolute paths
  require exact equality.

This lets variables typed as known library types get their own format rules
without per-line `eslint-disable` directives:

```ts
const namingConventionOptions = [
	{
		format: ["PascalCase"],
		modifiers: ["const"],
		selector: "variable",
		types: [
			// strict (module + name)
			{ name: "Entity", from: "@rbxts/jecs" },
			{ name: "Pair", from: "@rbxts/jecs" },
			// loose name-only match
			{ name: "MyLocalType" },
		],
	},
];
```

#### Module-only matchers

`from` also stands on its own. `{ from: "@rbxts/react" }` matches **every** type
the module declares, whatever its name — one entry instead of a list that goes
stale each time the library adds a type:

```ts
const componentNaming = [
	{
		format: ["StrictPascalCase"],
		selector: "variable",
		types: [{ from: "@rbxts/react" }],
	},
];
```

Two things to know before reaching for it:

- **Union arms are matched individually.** A union satisfies the selector only
  when every arm matches, so a module-only matcher does not match
  `React.ElementType` (`string | ComponentType<P>`) — the `string` arm is
  declared by no module. Name the union type itself instead —
  `{ name: "ElementType", from: "@rbxts/react" }`.
- **It is broad.** `{ from: "@rbxts/react" }` also covers `Binding`,
  `RefObject`, `Dispatch`, and `ReactNode`. To use it as a fallback behind
  narrower rules, put the specific matchers on a selector that already outranks
  it — an extra `modifiers` entry, or a `filter` — because a module-only matcher
  and a `name` + `from` matcher carry the same type weight and so do not sort
  against each other.

For sorting purposes, strict matchers (a `from` constraint at any depth,
including inside `returns`) take priority over loose matchers (no `from`), and
both take priority over the built-in type modifiers.

The `TypeMatcher` and `TypeReference` types are exported from the package root
so consumers can strongly type their config.

### `typeArgumentOf`

Some names are not the author's choice: they are keys of a shape handed to a
helper, and the helper's contract - not the codebase's casing rules - decides
how they are spelled. On Roblox, instance attributes are PascalCase, so a helper
that declares them takes a PascalCase type literal:

```ts
const logLevel = withAttributes<{ LogLevel: Level }>(Workspace).LogLevel;
```

`typeArgumentOf` restricts a selector to declarations written inside the
**explicit type arguments** of a call to one of the listed functions. Where
`types` describes the declaration's _value type_, `typeArgumentOf` describes
_where the declaration is written_ - the two never overlap, so a selector's
behaviour stays readable:

```js
const namingConventionOptions = [
	{
		format: ["strictCamelCase", "StrictPascalCase"],
		leadingUnderscore: "allowSingleOrDouble",
		selector: "typeProperty",
		typeArgumentOf: [
			{
				name: "withAttributes",
				from: "./src/shared/modules/utilities/roblox/with-attributes",
			},
		],
	},
	{ format: ["strictCamelCase"], selector: "typeProperty" },
];
```

Examples of **correct** code with that config:

```ts
import withAttributes from "./src/shared/modules/utilities/roblox/with-attributes";

const logLevel = withAttributes<{ LogLevel: Level }>(Workspace).LogLevel;

// nesting is unrestricted - the constraint holds anywhere inside the call's
// type arguments
withAttributes<{
	LogLevel: Level;
	Telemetry: { SampleRate: number };
}>(Workspace);
```

Examples of **incorrect** code with that config:

```ts
// outside the call, the ordinary `typeProperty` rule applies
interface Example {
	LogLevel: Level;
}

// a local function of the same name does not match: `from` pins the module the
// callee is declared in
function withAttributes<T extends object>(instance: object): T {
	return instance as T;
}

withAttributes<{ LogLevel: Level }>(Workspace);
```

Each entry takes `name`, `from`, or both:

- `name` is the name the called function is **declared** with. The callee is
  resolved through TypeScript's symbol table rather than compared textually, so
  a renamed import (`import attributes from "./with-attributes"`) still matches,
  and an unrelated local function of the same name does not. Default exports
  match the name written on the declaration -
  `export default function withAttributes() {}` is configured as
  `withAttributes`, not as `default`.
- `from` uses the same semantics as the `types` matcher above: a bare package
  specifier matches `/node_modules/<from>/` in the declaration's path, a
  path-form specifier matches the declaration path with `.ts` / `.tsx` / `.d.ts`
  stripped. On its own it matches every function the module declares.

Details worth knowing:

- Only **explicit** type arguments count. An inferred type argument has no
  syntax to sit inside, and type arguments written on a type reference
  (`Attributes<{ LogLevel: Level }>`) are not a call.
- Type arguments of `new` expressions are matched the same way as call
  expressions.
- The constraint applies to every selector, not only `typeProperty`: it is a
  question about position, so it composes with whatever the type argument
  happens to declare.
- A constrained selector **outranks** an otherwise equivalent unconstrained one,
  whichever order they are declared in, and outranks `types` matchers too - it
  narrows to one call site rather than to a type. A `from` constraint sorts
  ahead of a `name`-only one.

The `TypeArgumentReference` type is exported from the package root alongside
`TypeMatcher` and `TypeReference`.

### `componentProp`

A naming policy for React component props cannot use the file extension or a
`Props` suffix to find them: a TSX file also declares hook results, service
bags, and test harnesses. `componentProp: true` restricts a selector to members
of a type that a component actually takes as its props. Combine it with `types`
to give component-valued props their own format:

```js
const namingConventionOptions = [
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
```

Examples of **correct** code with that config:

```tsx
interface PanelProps {
	readonly Content: React.ComponentType;
	readonly onStateChange?: () => void;
	// a render callback returns JSX, but it is not a component
	readonly renderItem?: (index: number) => React.JSX.Element;
	readonly size: number;
}

// not props: no component takes this type, so the last selector applies
interface GuiHoverStateResult {
	readonly guiEvents: { readonly InputBegan?: () => void };
	readonly isHovered: boolean;
}

export function Panel(props: PanelProps): React.JSX.Element {
	return <frame />;
}
```

Examples of **incorrect** code with that config:

```tsx
interface PanelProps {
	readonly content: React.ComponentType;
	readonly Size: number;
}

export const Panel = React.memo((props: PanelProps) => {
	return <frame />;
});
```

A type is a props type when one of these takes it as its props:

- A function whose name starts with a capital letter, whose first parameter has
  a type annotation, and whose return type is a React element or node
  (`JSX.Element`, `ReactElement`, `ReactNode`, optionally with `null`,
  `undefined`, or a boolean). Function declarations, and arrow functions and
  function expressions assigned to a variable, count.
- A variable whose name starts with a capital letter and whose annotation is a
  component type: `FC`, `FunctionComponent`, `ComponentType`, `ComponentClass`,
  `VFC`, `ExoticComponent`, `NamedExoticComponent`, or
  `ForwardRefExoticComponent`, also through a project alias. A generic alias
  passes its type arguments through: `type View<P> = React.FC<P>` used as
  `View<PanelProps>` makes `PanelProps` a props type.
- A call to `memo` or `forwardRef`: the explicit props type argument
  (`memo<Props>`, `forwardRef<Ref, Props>`) and the first parameter of the
  function it wraps. The wrapped function needs no name or return type.
- A class that extends `Component` or `PureComponent`.

The component types, base classes, wrappers, and the `ReactElement`,
`ReactNode`, and `ReactPortal` return types must be React's own: the rule
resolves each name through TypeScript's symbol table, and the declaration must
come from `react`, `@types/react`, or `@rbxts/react`. The `react-x`
`importSource` setting adds its package (and its `@types` package), with a bare
scope such as `@rbxts` read as `@rbxts/react`. Thus a renamed import
(`import { FC as View } from "react"`) still matches, but a project type named
`ComponentType` or another library's `memo` does not.

From the props type, the rule follows type aliases (generic ones with their type
arguments), intersections, unions, `extends` clauses, and the `Partial`,
`Required`, `Readonly`, `PropsWithChildren`, and `PropsWithoutRef` generics.
Every interface and type literal it reaches declares props, in this file or in
any other file of the program. Some things are not props:

- **Nested shapes.** The members of `native: { BackgroundColor3: Color3 }` or of
  an event map that a prop refers to keep their own policy.
- **Members selected from another shape.** `Pick<GuiInputEvents, "InputBegan">`
  takes a member that `GuiInputEvents` owns, so `InputBegan` keeps the name its
  owner gives it. `Omit` is the same: in
  `interface ButtonProps extends Omit<BaseButtonProps, "onClick">`, only the
  members `ButtonProps` declares are props. If `BaseButtonProps` holds props
  too, use it as the props type of a component, or declare its members in
  `ButtonProps`.
- **Types declared in `.d.ts` files.** No one lints them.

Details worth knowing:

- Only `typeProperty` and `typeMethod` names can match, so the option is only
  accepted on those selectors and on `default`, `memberLike`, `property`, and
  `method`. A function-typed prop such as `onStateChange?: () => void` is a
  `typeMethod`.
- A `componentProp` selector **outranks** an otherwise equivalent unconstrained
  one, whichever order they are declared in, and also `types` and
  `typeArgumentOf` constraints. Add `types` to a `componentProp` selector to
  make it more specific than the plain `componentProp` selector.
- To find the components, the rule reads every source file of the program once
  per program. It does this only when a `componentProp` selector is configured.

## Further Reading

(Optional: Links to relevant roblox-ts documentation, GitHub issues, or related
concepts.)
