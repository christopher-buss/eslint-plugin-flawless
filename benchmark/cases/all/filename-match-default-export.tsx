// Coarse benchmark fixture for flawless/filename-match-default-export.
// The default export name differs from the file name, so the rule reports once;
// the leading declarations and ambient module give the traversal work to do.
declare module "*.luau" {
	const content: string;
	export default content;
}

const a0 = 0;
const a1 = 1;
const a2 = 2;
const a3 = 3;
const a4 = 4;
const a5 = 5;
const a6 = 6;
const a7 = 7;
const a8 = 8;
const a9 = 9;

const Widget = [a0, a1, a2, a3, a4, a5, a6, a7, a8, a9];

export default Widget;
