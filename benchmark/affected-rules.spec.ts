import { affectedRules, ALL } from "./affected-rules.mjs";

describe(affectedRules, () => {
	it("maps rule sources to their rule", () => {
		expect.assertions(1);

		expect(
			affectedRules([
				"src/rules/purity/rule.ts",
				"src/rules/arrow-return-style/worker.ts",
				"src/rules/purity/rule.ts",
			]),
		).toStrictEqual(["arrow-return-style", "purity"]);
	});

	it("maps benchmark fixtures to their rule", () => {
		expect.assertions(1);

		expect(
			affectedRules([
				"benchmark/cases/all/no-reflect-get.tsx",
				"benchmark/cases/floating-literals.ts",
				"benchmark/cases/max-files-per-directory/a.tsx",
				"benchmark/cases/realistic.ts",
				"benchmark/cases/typed/annotation-dense.ts",
				"benchmark/cases/typed/assertion-mixed.ts",
			]),
		).toStrictEqual([
			"arrow-return-style",
			"max-files-per-directory",
			"no-floating-point-equality",
			"no-incompatible-assertion-types",
			"no-redundant-type-annotation",
			"no-reflect-get",
		]);
	});

	it("ignores tests, docs, and files outside the benchmark's reach", () => {
		expect.assertions(1);

		expect(
			affectedRules([
				"src/rules/purity/rule.spec.ts",
				"src/rules/purity/documentation.md",
				"src/rules/test.ts",
				"src/oxlint.ts",
				"benchmark/README.md",
				"benchmark/codspeed.ts",
				"README.md",
				".github/workflows/ci.yaml",
			]),
		).toStrictEqual([]);
	});

	it.each([
		"src/rules/shared/reflect-method.ts",
		"src/utils/resolve.ts",
		"src/plugin.ts",
		"benchmark/config.ts",
		"benchmark/generate-cases.mjs",
		"patches/eslint-rule-benchmark.patch",
		".github/workflows/benchmark.yaml",
		"pnpm-lock.yaml",
		"tsconfig.json",
	])("runs everything when %s changes", (file) => {
		expect.assertions(1);

		expect(affectedRules(["src/rules/purity/rule.ts", file])).toBe(ALL);
	});
});
