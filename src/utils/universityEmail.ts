const EMAIL_STRUCTURE_REGEX =
	/^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;

/**
 * Known non-academic / consumer email domains that must always be rejected
 * even if someone tries a subdomain trick.
 */
const BLOCKED_CONSUMER_DOMAINS = new Set([
	"gmail.com",
	"googlemail.com",
	"yahoo.com",
	"ymail.com",
	"outlook.com",
	"hotmail.com",
	"live.com",
	"msn.com",
	"icloud.com",
	"me.com",
	"mac.com",
	"aol.com",
	"proton.me",
	"protonmail.com",
	"zoho.com",
	"yandex.com",
	"mail.com",
	"gmx.com",
]);

/**
 * Global university domains that do not use standard `.edu` / `.edu.<cc>` / `.ac.<cc>` suffixes.
 * Matches both the exact domain and any subdomain (e.g. `edu.eng.asu.eg` matches `asu.eg`).
 */
const GLOBAL_UNIVERSITY_DOMAINS = new Set([
	// Egypt & MENA
	"asu.eg",
	"cu.edu.eg",
	"alexu.edu.eg",
	"mans.edu.eg",
	"zu.edu.eg",
	"aun.edu.eg",
	"helwan.edu.eg",
	"tanta.edu.eg",
	"bu.edu.eg",
	"fayoum.edu.eg",
	"bsu.edu.eg",
	"minia.edu.eg",
	"sohag-univ.edu.eg",
	"svu.edu.eg",
	"aswu.edu.eg",
	"suezuniv.edu.eg",
	"scuegypt.edu.eg",
	"psu.edu.eg",
	"du.edu.eg",
	"kfs.edu.eg",
	"menofia.edu.eg",
	"damanhour.edu.eg",
	"azhar.edu.eg",
	"guc.edu.eg",
	"giu-uni.de",
	"aucegypt.edu",
	"zewailcity.edu.eg",
	"ejust.edu.eg",
	"nu.edu.eg",
	"nileuniversity.edu.eg",
	"aast.edu",
	"bue.edu.eg",
	"fue.edu.eg",
	"miuegypt.edu.eg",
	"must.edu.eg",
	"msa.edu.eg",
	"o6u.edu.eg",
	"mti.edu.eg",
	"pharos.edu.eg",
	"deltauniv.edu.eg",
	"horus.edu.eg",
	"eslsca.edu.eg",
	"gu.edu.eg",
	"aiu.edu.eg",
	"ksiu.edu.eg",
	"nmu.edu.eg",
	"kaust.edu.sa",
	"kfupm.edu.sa",
	"ksu.edu.sa",
	"kau.edu.sa",
	"qu.edu.qa",
	"aub.edu.lb",
	"lau.edu.lb",
	"ju.edu.jo",
	"just.edu.jo",
	"uaeu.ac.ae",
	"ku.ac.ae",
	// Europe (non-.ac/.edu)
	"tum.de",
	"lmu.de",
	"rwth-aachen.de",
	"tu-berlin.de",
	"tu-darmstadt.de",
	"tu-dresden.de",
	"tu-muenchen.de",
	"hu-berlin.de",
	"fu-berlin.de",
	"ethz.ch",
	"epfl.ch",
	"uzh.ch",
	"unige.ch",
	"unibe.ch",
	"unibas.ch",
	"tudelft.nl",
	"tue.nl",
	"uva.nl",
	"uu.nl",
	"ru.nl",
	"rug.nl",
	"vu.nl",
	"leidenuniv.nl",
	"utwente.nl",
	"wur.nl",
	"polytechnique.fr",
	"sorbonne-universite.fr",
	"universite-paris-saclay.fr",
	"ens.fr",
	"ens-lyon.fr",
	"inria.fr",
	"kth.se",
	"chalmers.se",
	"lu.se",
	"uu.se",
	"su.se",
	"polimi.it",
	"polito.it",
	"unibo.it",
	"uniroma1.it",
	"unipd.it",
	"unimi.it",
	"kuleuven.be",
	"ugent.be",
	"uclouvain.be",
	"ulb.be",
	"aalto.fi",
	"helsinki.fi",
	"dtu.dk",
	"ku.dk",
	"au.dk",
	"ntnu.no",
	"uio.no",
	"uib.no",
	"tcd.ie",
	"ucd.ie",
	"upm.es",
	"upc.edu",
	"ub.edu",
	"uam.es",
	"ucm.es",
	"ulisboa.pt",
	"up.pt",
	// Canada (uses .ca, not .edu)
	"utoronto.ca",
	"uwaterloo.ca",
	"ubc.ca",
	"mcgill.ca",
	"ualberta.ca",
	"ucalgary.ca",
	"umontreal.ca",
	"polymtl.ca",
	"uottawa.ca",
	"carleton.ca",
	"queensu.ca",
	"mcmaster.ca",
	"uwo.ca",
	"sfu.ca",
	"dal.ca",
	"yorku.ca",
	"concordia.ca",
	"uvic.ca",
	"usask.ca",
	"umanitoba.ca",
	"mun.ca",
]);

/**
 * Standard global academic domain patterns:
 * - `*.edu` (e.g. `mit.edu`, `cs.stanford.edu`)
 * - `*.edu.<cc>` (e.g. `cu.edu.eg`, `unsw.edu.au`, `tsinghua.edu.cn`)
 * - `*.ac.<cc>` (e.g. `ox.ac.uk`, `u-tokyo.ac.jp`, `kaist.ac.kr`)
 * - `*.uni-<name>.de`, `*.univ-<name>.fr`
 * - `edu.<institution>.<cc>` (e.g. `edu.eng.asu.eg`)
 */
const ACADEMIC_DOMAIN_PATTERNS: RegExp[] = [
	/\.edu$/i,
	/\.edu\.[a-z]{2,3}$/i,
	/\.ac\.[a-z]{2,3}$/i,
	/(?:^|\.)uni-[a-z0-9-]+\.de$/i,
	/(?:^|\.)univ-[a-z0-9-]+\.fr$/i,
	/(?:^|\.)edu\.[a-z0-9-]+\.[a-z]{2,3}$/i,
];

export const UNIVERSITY_EMAIL_ERROR_MESSAGE =
	"Please enter a valid university email address (e.g. name@university.edu or name@eng.asu.edu.eg). If your university domain isn't recognized yet, please reach out via our Contact Us page so we can add it.";

export function isStructurallyValidEmail(raw: string): boolean {
	const value = raw.trim();
	if (!value || value.length > 254) return false;
	const atIndex = value.indexOf("@");
	if (atIndex <= 0 || atIndex !== value.lastIndexOf("@")) return false;
	const local = value.slice(0, atIndex);
	if (local.length > 64) return false;
	return EMAIL_STRUCTURE_REGEX.test(value);
}

export function isUniversityEmailDomain(domain: string): boolean {
	const normalized = domain.trim().toLowerCase().replace(/\.$/, "");
	if (!normalized || !normalized.includes(".")) return false;

	// Reject consumer / free webmail domains explicitly
	for (const blocked of BLOCKED_CONSUMER_DOMAINS) {
		if (normalized === blocked || normalized.endsWith(`.${blocked}`)) {
			return false;
		}
	}

	// 1. Check standard global academic domain patterns (.edu, .edu.xx, .ac.xx, etc.)
	if (ACADEMIC_DOMAIN_PATTERNS.some((pattern) => pattern.test(normalized))) {
		return true;
	}

	// 2. Check explicit global university domain registry (exact match or subdomain)
	const parts = normalized.split(".");
	for (let i = 0; i <= parts.length - 2; i += 1) {
		const candidate = parts.slice(i).join(".");
		if (GLOBAL_UNIVERSITY_DOMAINS.has(candidate)) {
			return true;
		}
	}

	return false;
}

export function isValidUniversityEmail(raw: string): boolean {
	const value = raw.trim();
	if (!isStructurallyValidEmail(value)) return false;
	const domain = value.slice(value.lastIndexOf("@") + 1);
	return isUniversityEmailDomain(domain);
}
