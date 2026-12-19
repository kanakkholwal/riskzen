/**
 * Every threshold a decision depends on, in one place so the methodology page shows the numbers the code uses.
 * These are policy choices, set by reasoning about what is physically or administratively plausible, not fitted
 * to labelled data; the eval set checks them.
 */
export const RULES = {
	/** Name score at which a name-only screener raises a potential match. */
	potentialMatchScore: 0.85,
	/** Customer DOB vs list DOB: list dates are often year-only or approximate. */
	dobToleranceYears: 2,
	/** University entry age used to estimate birth year from education start. */
	universityEntryAge: 18,
	/** Nobody starts university or a listed job before this age, so it bounds the birth year. */
	minimumStartAge: 16,
	/** Education-based estimate this many years younger than the list person is implausible (entry at 33+). */
	educationGapYears: 15,
	/** Identity confidence a profile needs before its facts can discount a match. */
	evidenceConfidence: 0.8,
	/** Stricter bar for the career-vs-public-office rule. */
	careerRuleConfidence: 0.9,
	/** Private-sector career length that rules out a PEP entry with no birth date. */
	careerRuleYears: 10,
	/** Confidence ceiling for a profile that fails authenticity checks, below evidenceConfidence on purpose. */
	unverifiedProfileConfidence: 0.75,
	/** Same-name ambiguity: several matching profiles and no employer to pick one. */
	ambiguityFactor: 0.7,
	/** Sanctions block needs this name score plus a corroborating identifier. */
	blockNameScore: 0.92
} as const;
