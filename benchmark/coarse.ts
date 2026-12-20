// One coarse run per rule, shared by config.ts (timing) and scaling.ts (growth
// check); codspeed.ts also takes a few entries. arrow-return-style and no-floating-point-equality are profiled in
// detail in config.ts, so they are intentionally absent here. A rule needing
// options (to report at all) passes them through, matching the shape it would
// take in eslint config. A typed rule reports nothing without a program, so its
// entry pins `expectedReports`: config.ts and scaling.ts fail when the count
// differs, instead of timing a rule that did no type work.
export interface CoarseEntry {
	expectedReports?: number;
	options?: Array<unknown>;
	ruleId: string;
	testPath: string;
}

export const COARSE: Array<CoarseEntry> = [
	{
		options: [{ threshold: 2 }],
		ruleId: "cognitive-complexity",
		testPath: "./cases/all/cognitive-complexity.tsx",
	},
	{
		ruleId: "filename-match-default-export",
		testPath: "./cases/all/filename-match-default-export.tsx",
	},
	{ ruleId: "jsx-shorthand-boolean", testPath: "./cases/all/jsx-shorthand-boolean.tsx" },
	{ ruleId: "jsx-shorthand-fragment", testPath: "./cases/all/jsx-shorthand-fragment.tsx" },
	{
		options: [{ maximumWords: 8 }],
		ruleId: "max-comment-length",
		testPath: "./cases/all/max-comment-length.tsx",
	},
	{
		options: [{ max: 1 }],
		ruleId: "max-files-per-directory",
		testPath: "./cases/max-files-per-directory/a.tsx",
	},
	{
		options: [{ max: 5 }],
		ruleId: "max-lines-per-function",
		testPath: "./cases/all/max-lines-per-function.tsx",
	},
	{
		options: [{ format: ["camelCase"], selector: "variable" }],
		ruleId: "naming-convention",
		testPath: "./cases/all/naming-convention.tsx",
	},
	// Typed: the fixture lives in the typed project so the rule gets types.
	{
		expectedReports: 2,
		ruleId: "no-conditional-empty-object-spread",
		testPath: "./cases/typed/no-conditional-empty-object-spread.ts",
	},
	{
		ruleId: "no-conditional-in-test",
		testPath: "./cases/all/no-conditional-in-test.tsx",
	},
	{ ruleId: "no-em-dash", testPath: "./cases/all/no-em-dash.tsx" },
	{ ruleId: "no-export-default-arrow", testPath: "./cases/all/no-export-default-arrow.tsx" },
	{
		ruleId: "no-known-value-widening",
		testPath: "./cases/all/no-known-value-widening.tsx",
	},
	// Typed: the fixture lives in the typed project so the rule gets types.
	{
		expectedReports: 4,
		ruleId: "no-ignored-return",
		testPath: "./cases/typed/no-ignored-return.ts",
	},
	{ ruleId: "no-object-parameters", testPath: "./cases/all/no-object-parameters.tsx" },
	{ ruleId: "no-reflect-get", testPath: "./cases/all/no-reflect-get.tsx" },
	{ ruleId: "no-reflect-set", testPath: "./cases/all/no-reflect-set.tsx" },
	{ ruleId: "no-shape-in-symbol-names", testPath: "./cases/all/no-shape-in-symbol-names.tsx" },
	{ ruleId: "no-shared-mocks", testPath: "./cases/all/no-shared-mocks.tsx" },
	{ ruleId: "no-shared-test-state", testPath: "./cases/all/no-shared-test-state.tsx" },
	{ ruleId: "no-trivial-functions", testPath: "./cases/all/no-trivial-functions.tsx" },
	{ ruleId: "no-unknown-parameters", testPath: "./cases/all/no-unknown-parameters.tsx" },
	{
		ruleId: "no-unnecessary-prop-alias",
		testPath: "./cases/all/no-unnecessary-prop-alias.tsx",
	},
	{
		ruleId: "no-unnecessary-use-callback",
		testPath: "./cases/all/no-unnecessary-use-callback.tsx",
	},
	{ ruleId: "no-unnecessary-use-memo", testPath: "./cases/all/no-unnecessary-use-memo.tsx" },
	{
		ruleId: "no-unsafe-dictionary-type",
		testPath: "./cases/all/no-unsafe-dictionary-type.tsx",
	},
	{
		ruleId: "padding-after-expect-assertions",
		testPath: "./cases/all/padding-after-expect-assertions.tsx",
	},
	{
		ruleId: "prefer-destructuring-assignment",
		testPath: "./cases/all/prefer-destructuring-assignment.tsx",
	},
	{
		ruleId: "prefer-ending-with-an-expect",
		testPath: "./cases/all/prefer-ending-with-an-expect.tsx",
	},
	{
		ruleId: "prefer-expect-assertions-count",
		testPath: "./cases/all/prefer-expect-assertions-count.tsx",
	},
	{ ruleId: "prefer-mock-throw", testPath: "./cases/all/prefer-mock-throw.tsx" },
	{
		ruleId: "prefer-parameter-destructuring",
		testPath: "./cases/all/prefer-parameter-destructuring.tsx",
	},
	{
		ruleId: "prefer-vitest-local-context",
		testPath: "./cases/all/prefer-vitest-local-context.tsx",
	},
	{ ruleId: "purity", testPath: "./cases/all/purity.tsx" },
	{ ruleId: "react-namespace", testPath: "./cases/all/react-namespace.tsx" },
];
