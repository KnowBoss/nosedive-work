import { spawnSync } from "node:child_process";
import { i01a1335483aa776cb84df698b04adc06 as writeKbDoc } from "nosedive-core";
import { i01a13354894273b1be253424511ba82c as commitFiles } from "nosedive-core";
import type { Hero } from "./i01a15bb27d7c72258e54d02070189892.ts";
import { heroDoc, type Scope, upstreamOf } from "./i01a15bb27be9786f91885a2f0a0fa08e.ts";
import { i01a15bb27f1471549b097c2e37805132 as runGit } from "./i01a15bb27f1471549b097c2e37805132.ts";

/** How land reaches a host's pull requests; tests stand in for gh. */
export type Gh = (args: string[]) => { ok: boolean; text: string };
export const gh: Gh = (args) => {
	const result = spawnSync("gh", args, { encoding: "utf8", shell: false });
	return { ok: result.status === 0, text: (result.status === 0 ? result.stdout : result.stderr || result.error?.message || "").trim() };
};

/** What land reports for one scope: the pull request it recorded, or how to open and record one. */
export type Outcome = { scope: string; url?: string; recorded?: boolean; guidance?: string[] };

/**
 * After land, each writable scope whose work branch holds changes its trunk lacks has an open pull request recorded in the feat's
 * scope entry's prs (scope-prs, land-opens-prs). On a GitHub origin with gh working, an open pull request from the work branch
 * is found, else opened, ready unless the repo doc's meta.prs.draft is true (repo-prs-section), and its URL appended to prs, committed and pushed
 * with the hero's home. Anywhere else, or on any failure, it returns guidance: the branch and trunk to open one from and into, the
 * host's new-pull-request URL when it knows the host, and the crud input that appends its URL. It never throws for a pull request.
 *
 * @param hero The hero land ran in, back on the dive's home.
 * @param featId The feat whose scope entries declare the work branches.
 * @param scopes The dive's writable scopes, their checkouts fetched by land.
 * @param context The dive's name and id, for the pull request's title and body, its home, and the running core's version.
 * @param run How to reach GitHub; gh by default.
 * @returns One outcome per scope that needs a pull request.
 * @nosedive-feat 01a23e5e-94fc-7ba1-953e-86213bc2a6a1
 */
export function i01a23e5e94fc7ba1953e86213bc2a6a1(hero: Hero, featId: string, scopes: Scope[], context: { dive: string; diveId: string; home: string; version: string }, run: Gh = gh): Outcome[] {
	const feat = heroDoc(hero, featId);
	const outcomes: Outcome[] = [];
	for (const scope of scopes) {
		if (!scope.branch || !aheadOfTrunk(scope)) continue;
		const prs = feat ? prsOf(feat.fm.scopes, scope.repoId) : [];
		const meta = (scope.repo.fm.meta ?? {}) as { remotes?: { origin?: unknown }; prs?: { draft?: unknown } };
		const origin = String(meta.remotes?.origin ?? "");
		const draft = meta.prs?.draft === true;
		const github = /github\.com[:/]([^/]+)\/([^/]+?)(?:\.git)?\/?$/.exec(origin);
		const automated = github ? openOrFind(run, github[1]!, github[2]!, scope, draft, feat?.fm, context) : undefined;
		if (automated) {
			const known = prs.some((url) => same(url, automated));
			outcomes.push({ scope: scope.name, url: automated, recorded: !known });
			if (!known && feat) appendPr(feat, scope.repoId, automated);
			continue;
		}
		// Already recorded and, as far as land can tell, still the scope's pull request: nothing to say.
		if (prs.length > 0 && !github) continue;
		outcomes.push({ scope: scope.name, guidance: guidance(origin, scope, draft, featId, prs) });
	}
	if (feat && outcomes.some((outcome) => outcome.recorded)) {
		commitFiles(hero.dir, [feat.path], `land(${context.dive}): pull requests recorded`, context.version);
		const up = upstreamOf(hero, context.home);
		const pushed = up ? runGit(hero.dir, "push", "-q", up.remote, `HEAD:refs/heads/${up.name}`) : { ok: false, text: `${context.home} has no upstream` };
		if (!pushed.ok) for (const outcome of outcomes) if (outcome.recorded) outcome.guidance = [`recorded in ${feat.path}, but not pushed: ${pushed.text}; push ${context.home}`];
	}
	return outcomes;
}

/** The lines land prints for the outcomes. */
export function describe(outcomes: Outcome[]): string[] {
	return outcomes.flatMap((outcome) => [
		...(outcome.url ? [`- ${outcome.scope}: pull request ${outcome.url}${outcome.recorded ? ", recorded in prs" : ""}`] : []),
		...(outcome.guidance ? [`- ${outcome.scope}: no pull request was opened or recorded`, ...outcome.guidance.map((line) => `  ${line}`)] : []),
	]);
}

/** Whether the scope's work branch holds changes its trunk lacks: merging it into trunk would change trunk's tree. */
function aheadOfTrunk(scope: Scope): boolean {
	const fetched = runGit(scope.dir, "fetch", "-q", "origin", `+refs/heads/${scope.trunk}:refs/remotes/origin/${scope.trunk}`, `+refs/heads/${scope.branch}:refs/remotes/origin/${scope.branch}`);
	if (!fetched.ok) return false;
	const merged = runGit(scope.dir, "merge-tree", "--write-tree", `origin/${scope.trunk}`, `origin/${scope.branch}`);
	const trunkTree = runGit(scope.dir, "rev-parse", `origin/${scope.trunk}^{tree}`).text;
	return !(merged.ok && merged.text.split("\n")[0] === trunkTree);
}

/** The prs a feat's scope entry for the repo lists. */
function prsOf(scopes: unknown, repoId: string): string[] {
	for (const entry of Array.isArray(scopes) ? scopes : []) {
		const value = entry && typeof entry === "object" ? (entry as Record<string, unknown>)[repoId] : undefined;
		const prs = value && typeof value === "object" ? (value as { prs?: unknown }).prs : undefined;
		if (Array.isArray(prs)) return prs.map(String);
	}
	return [];
}

/** Two pull request URLs name the same one, a trailing slash or fragment aside. */
function same(a: string, b: string): boolean {
	const norm = (url: string) => url.replace(/#.*$/, "").replace(/\/+$/, "");
	return norm(a) === norm(b);
}

/** Appends a URL to the feat's scope entry's prs, written to the doc (scope-prs: append-only). */
function appendPr(feat: NonNullable<ReturnType<typeof heroDoc>>, repoId: string, url: string): void {
	const scopes = feat.yaml.get("scopes") as { items: { get(key: string): { get(key: string): { items?: unknown[]; add?(value: unknown): void } | undefined; set(key: string, value: unknown): void } | undefined }[] } | undefined;
	for (const item of scopes?.items ?? []) {
		const entry = item.get?.(repoId);
		if (!entry) continue;
		const prs = entry.get("prs");
		if (prs?.add) prs.add(url);
		else entry.set("prs", [url]);
	}
	writeKbDoc(feat.path, feat.yaml, feat.body);
}

/** An open pull request from the work branch into trunk, found or opened with gh; undefined when gh cannot. */
function openOrFind(run: Gh, owner: string, repo: string, scope: Scope, draft: boolean, feat: Record<string, unknown> | undefined, context: { dive: string; diveId: string }): string | undefined {
	const open = run(["api", `repos/${owner}/${repo}/pulls?state=open&head=${owner}:${scope.branch}&base=${scope.trunk}`, "--jq", ".[0].html_url // empty"]);
	if (!open.ok) return undefined;
	if (open.text) return open.text;
	const title = feat ? `${String(feat.name)}: ${String(feat.gist ?? "")}`.slice(0, 250) : String(scope.branch);
	const body = `Work of feat ${feat ? String(feat.id) : ""} (${feat ? String(feat.name) : ""}), opened by \`nosedive land\` for dive ${context.dive} (${context.diveId}).`;
	const made = run(["api", "-X", "POST", `repos/${owner}/${repo}/pulls`, "-f", `title=${title}`, "-f", `head=${scope.branch}`, "-f", `base=${scope.trunk}`, "-F", `draft=${draft}`, "-f", `body=${body}`, "--jq", ".html_url"]);
	return made.ok && made.text ? made.text : undefined;
}

/** How to open the pull request by hand, and the crud input that records it. */
function guidance(origin: string, scope: Scope, draft: boolean, featId: string, prs: string[]): string[] {
	const web = webUrl(origin);
	const compare = !web ? undefined : web.host === "github.com" ? `${web.base}/compare/${scope.trunk}...${scope.branch}?expand=1` : web.host.includes("gitlab") ? `${web.base}/-/merge_requests/new?merge_request[source_branch]=${scope.branch}&merge_request[target_branch]=${scope.trunk}` : web.host === "bitbucket.org" ? `${web.base}/pull-requests/new?source=${scope.branch}&dest=${scope.trunk}` : web.host === "dev.azure.com" ? `${web.base}/pullrequestcreate?sourceRef=${scope.branch}&targetRef=${scope.trunk}` : undefined;
	const input = JSON.stringify({ [scope.repoId]: { prs: [...prs, "<pull request URL>"] } });
	return [
		`open a pull request from ${scope.branch} into ${scope.trunk} on ${origin}${draft ? ", as a draft" : ""}${compare ? `: ${compare}` : ""}`,
		`then record it: echo '${input}' | nosedive crud ${featId} --scopes -`,
	];
}

/** A remote's web address and host, for the hosts land knows; undefined for a path or an unknown form. */
function webUrl(origin: string): { host: string; base: string } | undefined {
	const match = /^(?:https?:\/\/|ssh:\/\/)?(?:[^@/]+@)?([^/:]+)[:/](.+?)(?:\.git)?\/?$/.exec(origin);
	if (!match || origin.startsWith("/") || origin.startsWith(".")) return undefined;
	const host = match[1]!.replace(/^ssh\./, "");
	return { host, base: `https://${host}/${match[2]}` };
}
