import type { LivePep, ResolvedProfile } from '#lib/types.ts';

const PEP_TITLE =
	/\b(minister|member of parliament|mp|mla|mlc|senator|congress(wo)?man|ambassador|high commissioner|governor|judge|justice|mayor|chief secretary|cabinet secretary|ias|ips|ifs|director general|attorney general|central bank|deputy governor|state minister)\b/i;
const PEP_EMPLOYER =
	/\b(ministry of|parliament|lok sabha|rajya sabha|legislative assembly|government of|supreme court|high court|embassy|reserve bank of india|central bank|cabinet office|house of (commons|lords|representatives)|senate)\b/i;

/** Flags a politically exposed role from live career data, before any vendor list has it. */
export function detectLivePep(profile: ResolvedProfile | null): LivePep | null {
	if (!profile) return null;
	const roles = [...profile.roles].sort((a, b) => Number(b.current) - Number(a.current));
	for (const role of roles) {
		if (PEP_TITLE.test(role.title ?? '') || PEP_EMPLOYER.test(role.company)) {
			return {
				title: role.title ?? 'Unknown role',
				employer: role.company,
				since: role.start,
				current: role.current
			};
		}
	}
	return null;
}
