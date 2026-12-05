import type { GateCtx } from "nosedive-core";
import { changesTrunk, gh, type Gh, i01a245f16aef752ba6159aa92a44ead5 as githubOf } from "./i01a245f16aef752ba6159aa92a44ead5.ts";
import type { LandExtra } from "./i2bcf8d7ee2645df5b261ee1b2135d190.ts";

/**
 * Refuses a land that could not open its pull request: for a scope whose work, merged into trunk, would change it, the origin must be
 * GitHub, `gh` signed in, and the account able to push to the repo. The refusal names the fix. A scope whose work trunk already holds
 * needs no pull request and is not checked.
 *
 * @param ctx The hook gate's context: the scope's repo doc, and land's `extra` (see land).
 * @param run How to reach GitHub; gh by default.
 * @nosedive-feat 01a24485-1674-796c-8243-88ca000b058e
 */
export async function i24460c8542a25690b88ab2f5f1ba80da(ctx: GateCtx, run: Gh = gh): Promise<void> {
	const extra = ctx.extra as LandExtra | undefined;
	if (!extra) throw new Error("pull-request is a land gate, linked `land.gate`: it was run by nothing that gives it land's extra");
	const scope = extra.scopes.find((each) => each.repoId === ctx.doc.fm.id);
	if (!scope) return;
	// What land is about to push: the checkout's tip, which holds the work branch's commits too.
	if (!changesTrunk(scope, "HEAD")) return;
	const where = githubOf(scope.origin);
	if (!where) throw new Error(`${scope.name}'s origin ${scope.origin} is not GitHub: pull-request opens GitHub pull requests only, unlink it from this repo`);
	const slug = `${where.owner}/${where.repo}`;
	const signedIn = run(["auth", "status", "--hostname", "github.com"]);
	if (!signedIn.ok) throw new Error(`cannot open a pull request for ${slug}: ${/not installed/.test(signedIn.text) ? "gh is not installed" : "gh is not signed in to github.com"}; run \`gh auth login\``);
	const push = run(["api", `repos/${slug}`, "--jq", ".permissions.push"]);
	if (!push.ok) throw new Error(`cannot open a pull request for ${slug}: gh cannot read it (${push.text.split("\n")[0]}); run \`gh auth login\` as an account that can see it`);
	if (push.text !== "true") throw new Error(`cannot open a pull request for ${slug}: no push access to ${slug}; sign in as an account that has it with \`gh auth login\``);
}
