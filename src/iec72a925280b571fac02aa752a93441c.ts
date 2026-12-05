import type { GateCtx } from "nosedive-core";
import { changesTrunk, gh, type Gh, i01a245f16aef752ba6159aa92a44ead5 as githubOf } from "./i01a245f16aef752ba6159aa92a44ead5.ts";
import type { LandExtra } from "./i2bcf8d7ee2645df5b261ee1b2135d190.ts";

/**
 * After land has pushed, finds the open pull request from the scope's work branch into trunk, else opens one titled
 * `<feat name>: <feat gist>`, ready unless the repo doc's `meta.prs.draft` is true (repo-prs-section), and hands its URL to land's
 * `extra.record`, which writes it to the feat's `prs`. A scope whose work trunk already holds gets none. It throws when it cannot,
 * which land reports loudly, the land standing.
 *
 * @param ctx The hook gate's context: the scope's repo doc, and land's `extra` (see land).
 * @param run How to reach GitHub; gh by default.
 * @nosedive-feat 01a24485-1674-796c-8243-88ca000b058e
 */
export async function iec72a925280b571fac02aa752a93441c(ctx: GateCtx, run: Gh = gh): Promise<void> {
	const extra = ctx.extra as LandExtra | undefined;
	if (!extra) throw new Error("pull-request is a land gate, linked `land.gate`: it was run by nothing that gives it land's extra");
	const scope = extra.scopes.find((each) => each.repoId === ctx.doc.fm.id);
	if (!scope) return;
	// What land pushed: the work branch as origin holds it.
	if (!changesTrunk(scope, `origin/${scope.branch}`)) return;
	const where = githubOf(scope.origin);
	if (!where) throw new Error(`${scope.name}'s origin ${scope.origin} is not GitHub: pull-request opens GitHub pull requests only, unlink it from this repo`);
	const slug = `${where.owner}/${where.repo}`;
	const found = run(["api", `repos/${slug}/pulls?state=open&head=${where.owner}:${scope.branch}&base=${scope.trunk}`, "--jq", ".[0].html_url // empty"]);
	if (!found.ok) throw new Error(`cannot look for ${slug}'s pull request from ${scope.branch}: ${found.text}`);
	if (found.text) {
		extra.record(scope.repoId, found.text);
		return;
	}
	const draft = ((ctx.doc.fm.meta ?? {}) as { prs?: { draft?: unknown } }).prs?.draft === true;
	const title = `${extra.feat.name}: ${extra.feat.gist}`.slice(0, 250);
	const body = `Work of feat ${extra.feat.id} (${extra.feat.name}), opened by \`nosedive land\` for dive ${extra.dive.name} (${extra.dive.id}).`;
	const made = run(["api", "-X", "POST", `repos/${slug}/pulls`, "-f", `title=${title}`, "-f", `head=${scope.branch}`, "-f", `base=${scope.trunk}`, "-F", `draft=${draft}`, "-f", `body=${body}`, "--jq", ".html_url"]);
	if (!made.ok || !made.text) throw new Error(`cannot open a pull request from ${scope.branch} into ${scope.trunk} on ${slug}: ${made.text || "gh gave no URL"}`);
	extra.record(scope.repoId, made.text);
}
