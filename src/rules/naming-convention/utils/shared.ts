import type {
	IndividualAndMetaSelectorsString,
	MetaSelectorString,
	MetaSelectorType,
	SelectorString,
	SelectorType,
} from "./enums.ts";
import { MetaSelector } from "./enums.ts";

const META_SELECTOR_VALUES = new Set<MetaSelectorType | SelectorType>(Object.values(MetaSelector));

export function isMetaSelector(
	selector: IndividualAndMetaSelectorsString,
): selector is MetaSelectorString {
	return selector in MetaSelector;
}

export function isMetaSelectorValue(selector: MetaSelectorType | SelectorType): boolean {
	return META_SELECTOR_VALUES.has(selector);
}

export function isMethodOrPropertySelector(
	selector: IndividualAndMetaSelectorsString | MetaSelectorType | SelectorType,
): boolean {
	return selector === MetaSelector.method || selector === MetaSelector.property;
}

export function selectorTypeToMessageString(selectorType: SelectorString): string {
	const notCamelCase = selectorType.replaceAll(/([A-Z])/g, " $1");
	return notCamelCase.charAt(0).toUpperCase() + notCamelCase.slice(1);
}
