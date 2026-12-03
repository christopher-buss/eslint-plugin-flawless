interface Options {
	retries?: number | undefined;
	timeout?: number | undefined;
}

declare const enabled: boolean;
declare const timeout: number | undefined;

export const options: Options = {
	...(timeout !== undefined ? { timeout } : {}),
	...(enabled && { retries: 1 }),
};
