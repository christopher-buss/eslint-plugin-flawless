# Limit the source files that sit directly in one directory

📝 Limit the source files that sit directly in one directory.

<!-- end auto-generated rule header -->
<!-- Do not manually modify this header. Run: `pnpm eslint-docs` -->

## Rule details

A directory with many source files side by side hides its structure. A reader
cannot see which files work together. This rule reports a directory that holds
more source files directly than the configured maximum.

Only files directly in the directory count. Files in subdirectories do not
count.

A file counts when it has one of these extensions: `.ts`, `.tsx`, `.mts`,
`.cts`, `.js`, `.jsx`, `.mjs`, `.cjs`. These files do not count:

- Declaration files: `.d.ts`, `.d.mts`, `.d.cts`.
- Test files: the name has `.spec.`, `.spec-d.`, `.test.`, `.test-d.`, `.e2e.`,
  `.test-utils.`, or `.fixture.` before the extension.
- Generated files: the name has a `generated` segment, such as
  `schema.generated.ts`.

The rule ignores a directory when the directory itself, or a directory between
the working directory and it, is named `test`, `tests`, `__tests__`, `e2e`,
`generated`, or `__generated__`.

The rule reads the directory from disk. It reports once per directory, at the
start of the counted file that sorts first by name. Names sort by UTF-16 code
unit, so uppercase letters sort before lowercase letters. The message names the
directory relative to the working directory.

This rule is a port of `max-files-per-directory` from
[landmines](https://github.com/interfere-inc/landmines) (MIT). It has no
allowlist, and it also excludes `.spec` and type test files, and `.d.mts` and
`.d.cts` declaration files as well as `.d.ts`.

## Examples

Examples of **incorrect** code for this rule, with `{ "max": 3 }`:

```text
src/
├── cache.ts      <- reported here
├── client.ts
├── parser.ts
└── retry.ts
```

Examples of **correct** code for this rule, with `{ "max": 3 }`:

```text
src/
├── client.ts
├── client.spec.ts
├── http/
│   ├── cache.ts
│   └── retry.ts
└── parser.ts
```

## Options

- `max` (`integer`, default `7`): the maximum number of counted source files one
  directory may hold directly.

<!-- begin auto-generated rule options list -->

| Name  | Description                                                                 | Type    | Default |
| :---- | :-------------------------------------------------------------------------- | :------ | :------ |
| `max` | The maximum number of counted source files one directory may hold directly. | Integer | `7`     |

<!-- end auto-generated rule options list -->

Example configuration:

```json
{
	"flawless/max-files-per-directory": ["error", { "max": 10 }]
}
```

## When Not To Use It

Turn the rule off for a directory whose flat layout is fixed by a tool, such as
a framework's routes folder.
