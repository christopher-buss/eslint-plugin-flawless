# Require the name of the default export to match the file name

📝 Require the name of the default export to match the file name.

<!-- end auto-generated rule header -->
<!-- Do not manually modify this header. Run: `pnpm eslint-docs` -->

## Rule details

A module whose only export is a default export is easier to find when the file
has the same name as the export. This rule reports a top-level default export
whose name is different from the file name.

The rule checks these default exports:

- a named class: `export default class Foo {}`
- a named function: `export default function foo() {}`
- an identifier with exactly one definition that is a class, a function or a
  `const` variable: `const foo = 1; export default foo;`

The rule does not check anonymous classes and functions, other expressions, or
identifiers declared with `let`, `var` or `import`.

The rule does not check a file when:

- the file has a top-level named export (`export const`, `export { … }`,
  `export … from` or `export *`)
- the file name, without its extension, is `index`
- the file is `index.d.ts`, `index.d.mts` or `index.d.cts`

Names are compared without case, after the rule removes `_` and `-` from both
names and `.` from the file name. Thus `MyClass` matches `my-class.ts`,
`my_class.ts` and `myclass.ts`. The rule also compares the name with the file
name with one more extension removed, so `foo.spec.ts` and `luau.d.ts` compare
as `foo` and `luau`.

Ambient `declare class` and `declare function` declarations count as classes and
functions, and `declare const` counts as a `const` variable.

### Difference from `sonarjs/file-name-differ-from-class`

This rule has the same checks as `sonarjs/file-name-differ-from-class` (S3317),
with these changes:

- Only default exports at the top level of the file count. A default export in a
  `declare module`, `declare global` or `namespace` block belongs to a different
  module, so the rule ignores it. S3317 reports it.
- Only top-level named exports stop the check. A named export in a
  `declare module` block does not change the result for the file.
- The report is on the default export, not at the start of the file.
- A bodiless default function (`export default function foo(): void;`) counts as
  a function. S3317 ignores it.
- The rule removes only a real extension for the second comparison. In S3317, a
  file name with one dot loses its last character, so `fo` matches `foo.ts`.
- The rule does not check a declaration file named `index.d.ts`, `index.d.mts`
  or `index.d.cts`. S3317 checks it.

## Examples

Examples of **incorrect** code for this rule:

```ts
// File: foo.ts
export default class Bar {
	public readonly id = 1;
}
```

```ts
// File: foo.ts
const bar = 1;
export default bar;
```

```ts
// File: foo.d.ts
declare const bar: string;
export default bar;
```

Examples of **correct** code for this rule:

```ts
// File: my-class.ts
export default class MyClass {
	public readonly id = 1;
}
```

```ts
// File: luau.d.ts
declare module "*.luau" {
	const content: string;
	export default content;
}
```

```ts
// File: foo.ts
export const a = 1;
export default class Bar {
	public readonly id = 1;
}
```

```ts
// File: index.ts
export default class Anything {
	public readonly id = 1;
}
```
