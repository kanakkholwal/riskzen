import { z } from 'zod';

export const customerSchema = z.object({
	id: z.string().min(1),
	type: z.enum(['person', 'company']).default('person'),
	name: z.string().min(1),
	email: z.string().optional(),
	dob: z.string().optional(),
	country: z.string().optional(),
	employer: z.string().optional(),
	title: z.string().optional(),
	profileUrl: z.string().url().optional()
});
export type Customer = z.infer<typeof customerSchema>;

export type ListKind = 'sanction' | 'pep';

export interface ListEntity {
	id: string;
	schema: string;
	name: string;
	aliases: string[];
	birthDates: string[];
	countries: string[];
	datasets: string[];
	programs: string | null;
	kind: ListKind;
}

export interface ListHit {
	entity: ListEntity;
	nameScore: number;
	matchedAlias: string;
	/** What a name-only screener would raise (score >= 0.85). */
	legacyAlert: boolean;
}

export interface Role {
	company: string;
	title: string | null;
	start: string | null;
	end: string | null;
	current: boolean;
}

export interface ResolvedProfile {
	personId: number;
	name: string;
	headline: string | null;
	location: { raw: string | null; country: string | null };
	roles: Role[];
	education: { school: string; startYear: number | null; endYear: number | null }[];
	profileUrl: string | null;
	method: 'url' | 'search' | 'kyb';
	confidence: number;
	/** Estimated from education start only; Crustdata has no DOB field. */
	inferredBirthYear: number | null;
	/** Latest possible birth year: 16 years before the earliest education or job on the profile. */
	latestBirthYear: number | null;
	/** People in Crustdata with this name in the search scope; high means news needs an identity anchor. */
	namesakes: number | null;
}

export type EvidenceKind = 'contradiction' | 'support' | 'missing';

export interface Evidence {
	kind: EvidenceKind;
	hard: boolean;
	field: string;
	customerValue: string | null;
	listValue: string | null;
	note: string;
	source: string | null;
}

export type Verdict = 'likely_false_positive' | 'escalate' | 'insufficient_evidence';

export interface HitDecision {
	hit: ListHit;
	verdict: Verdict;
	reasons: string[];
	evidence: Evidence[];
}

export const mediaCategories = [
	'fraud',
	'bribery_corruption',
	'money_laundering',
	'sanctions_evasion',
	'terrorism',
	'other_crime',
	'none'
] as const;

export const subjectRoles = [
	'perpetrator',
	'accused',
	'victim',
	'witness',
	'cleared',
	'mentioned',
	'not_subject'
] as const;
export const legalStages = [
	'allegation',
	'investigation',
	'charged',
	'convicted',
	'acquitted_or_dropped',
	'settled',
	'none'
] as const;

export const mediaTagSchema = z.object({
	category: z.enum(mediaCategories),
	subjectRole: z.enum(subjectRoles).describe("The subject's role in the reported matter"),
	legalStage: z.enum(legalStages).describe('Furthest legal stage the snippet states, not implies'),
	quote: z.string().describe('Verbatim sentence from the snippet that supports the tag; empty if none')
});
export type MediaTag = z.infer<typeof mediaTagSchema>;

export type SourceTier = 'official' | 'major' | 'other' | 'social';
/** confirmed: an employer or city anchor appears; name_only: unique name; namesake_risk: common name, no anchor. */
export type IdentityMatch = 'confirmed' | 'name_only' | 'namesake_risk';

export interface MediaFinding extends MediaTag {
	url: string;
	title: string;
	snippet: string;
	domain: string;
	source: 'news' | 'social' | 'web';
	tier: SourceTier;
	identity: IdentityMatch;
	/** Distinct credible domains reporting the same category for this subject. */
	corroboration: number;
	/** 0 to 1: stage x role x source tier x corroboration; 0 when identity is a namesake risk. */
	weight: number;
	/** True when weight crosses the escalation threshold. */
	adverse: boolean;
	taggedBy: 'llm' | 'keywords';
}

export interface LivePep {
	title: string;
	employer: string;
	since: string | null;
	current: boolean;
}

export interface ScreeningResult {
	customer: Customer;
	hits: ListHit[];
	profile: ResolvedProfile | null;
	decisions: HitDecision[];
	media: MediaFinding[];
	livePep: LivePep | null;
	overall: Verdict | 'clear';
	legacyAlerts: number;
	/** Sources independent of Crustdata that agree or disagree with the resolved profile. */
	corroboration?: Corroboration;
	str?: StrDraft;
	/** Set when an analyst marks the case suspicious; unlocks the Principal Officer memo. */
	suspicion?: { markedAt: string };
	screenedAt: string;
}

/** LLM-written grounds for the Principal Officer escalation memo; the rest is built from evidence. */
export interface StrDraft {
	groundsOfSuspicion: string;
	redFlags: string[];
	draftedAt: string;
}

export interface Corroboration {
	/** The customer's own KYC declaration vs the profile's current employer. */
	declaredEmployer: 'agrees' | 'disagrees' | 'not_declared';
	/** Non-social publishers that name this person together with the profile's employer. */
	press: { domain: string; url: string }[];
}
