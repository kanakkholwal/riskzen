import type { MediaFinding } from '#lib/types.ts';
import { weightParts } from './media-score.ts';

export const CATEGORY_LABEL: Record<MediaFinding['category'], string> = {
	fraud: 'Fraud',
	bribery_corruption: 'Bribery or corruption',
	money_laundering: 'Money laundering',
	sanctions_evasion: 'Sanctions evasion',
	terrorism: 'Terrorism',
	other_crime: 'Other crime',
	none: 'No wrongdoing reported'
};

export const ROLE_LABEL: Record<MediaFinding['subjectRole'], string> = {
	perpetrator: 'Named as perpetrator',
	accused: 'Accused',
	victim: 'Victim',
	witness: 'Witness',
	cleared: 'Cleared',
	mentioned: 'Mentioned only',
	not_subject: 'About someone else'
};

export const STAGE_LABEL: Record<MediaFinding['legalStage'], string> = {
	allegation: 'Allegation',
	investigation: 'Under investigation',
	charged: 'Charged',
	convicted: 'Convicted',
	acquitted_or_dropped: 'Acquitted or dropped',
	settled: 'Settled',
	none: 'None'
};

export const TIER_LABEL: Record<MediaFinding['tier'], string> = {
	official: 'Official source',
	major: 'Major outlet',
	other: 'Other site',
	social: 'Social media'
};

export const IDENTITY_LABEL: Record<MediaFinding['identity'], string> = {
	confirmed: 'Yes: employer or city named',
	name_only: 'Probably: uncommon name',
	namesake_risk: 'Unclear: likely a namesake'
};

/** Why an article carries no weight, in one phrase. */
export function zeroReason(m: MediaFinding): string {
	const w = weightParts(m);
	if (!w.identity) return 'Likely a namesake: no employer or city in the article';
	if (w.categoryNone) return 'No wrongdoing reported';
	if (!w.role) return `Customer ${ROLE_LABEL[m.subjectRole].toLowerCase()}`;
	if (!w.stage) return STAGE_LABEL[m.legalStage];
	return 'Below threshold';
}
