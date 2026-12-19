import type { ListEntity } from '#lib/types.ts';

export interface SourceLink {
	label: string;
	url: string;
}

/** Public OpenSanctions page for a list entry: datasets, aliases, birth dates and the original designations. */
export const listEntryUrl = (e: Pick<ListEntity, 'id'>) =>
	`https://www.opensanctions.org/entities/${encodeURIComponent(e.id)}/`;

export const FATF_LISTS: SourceLink = {
	label: 'FATF statement, 30 Oct 2026',
	url: 'https://www.fatf-gafi.org/en/countries/black-and-grey-lists.html'
};
