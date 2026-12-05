import { spawnSync } from "node:child_process";
import { i01a15bb27f1471549b097c2e37805132 as runGit } from "./i01a15bb27f1471549b097c2e37805132.ts";

/** How the pull-request gate reaches GitHub; its tests stand in for gh. */
export type Gh = (args: string[]) => { ok: boolean; text: string };

/** gh, run without a shell; a gh that is not installed says so. */
export const gh: Gh = (args) => {
	const result = spawnSync("gh", args, { encoding: "utf8", shell: false });
	if ((result.error as NodeJS.ErrnoException | undefined)?.code === "ENOENT") return { ok: false, text: "gh is not installed" };
	return { ok: result.status === 0, text: (result.status === 0 ? result.stdout : result.stderr || result.error?.message || "").trim() };
};

/** The owner and repo of a github.com origin, in any of its spellings; undefined for any other. */
export function i01a245f16aef752ba6159aa92a44ead5(origin: string): { owner: string; repo: string } | undefined {
	const match = /^(?:https?:\/\/|ssh:\/\/)?(?:[^@/]+@)?github\.com(?::\d+)?[:/]([^/]+)\/([^/]+?)(?:\.git)?\/?$/.exec(origin);
	return match ? { owner: match[1]!, repo: match[2]! } : undefined;
}

/**
 * Whether merging `head` into the scope's trunk, as origin holds it, would change trunk's tree (`git merge-tree --write-tree`): a work
 * branch already squashed or merged into trunk holds nothing a pull request would bring. A merge that conflicts changes it. Fetches trunk,
 * and the work branch when `head` is its origin ref; throws when it cannot, rather than guess.
 */
export function changesTrunk(scope: { dir: string; branch: string; trunk: string }, head: string): boolean {
	const refs = [`+refs/heads/${scope.trunk}:refs/remotes/origin/${scope.trunk}`, ...(head === `origin/${scope.branch}` ? [`+refs/heads/${scope.branch}:refs/remotes/origin/${scope.branch}`] : [])];
	const fetched = runGit(scope.dir, "fetch", "-q", "origin", ...refs);
	if (!fetched.ok) throw new Error(`cannot fetch origin/${scope.trunk} in ${scope.dir} to tell whether ${scope.branch} changes it: ${fetched.text}`);
	const merged = runGit(scope.dir, "merge-tree", "--write-tree", `origin/${scope.trunk}`, head);
	const trunkTree = runGit(scope.dir, "rev-parse", `origin/${scope.trunk}^{tree}`).text;
	return !(merged.ok && merged.text.split("\n")[0] === trunkTree);
}
