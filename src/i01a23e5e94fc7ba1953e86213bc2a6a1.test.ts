import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { i01a1335485c67c95b7efdf2f0e03cfd6 as findBridge } from "nosedive-core";
import { repoDoc, type Scope } from "./i01a15bb27be9786f91885a2f0a0fa08e.ts";
import { describe, type Gh, i01a23e5e94fc7ba1953e86213bc2a6a1 as landPullRequests } from "./i01a23e5e94fc7ba1953e86213bc2a6a1.ts";
import { fixture, git, tempDir } from "../test/harness.ts";

/** A fixture whose data remote's work/ideas holds a commit main lacks, and the feat's scope as land would pass it. */
function landed(label: string, origin?: string, meta: Record<string, unknown> = {}) {
	const f = fixture(label);
	const dir = join(tempDir(`${label}-checkout`), "data");
	git(f.hero, "clone", "-q", f.remote, dir);
	git(dir, "config", "user.name", "Work Test");
	git(dir, "config", "user.email", "diver@example.com");
	writeFileSync(join(dir, "idea.md"), "an idea\n");
	git(dir, "add", "-A");
	git(dir, "commit", "-q", "-m", "an idea");
	git(dir, "push", "-q", "origin", "HEAD:refs/heads/work/ideas");
	const hero = findBridge(f.hero)!;
	const doc = repoDoc(hero, f.repoId);
	const remotes = { origin: origin ?? f.remote };
	const repo = { ...doc, fm: { ...doc.fm, meta: { ...(doc.fm.meta as object), remotes, ...meta } } };
	const scope: Scope = { repoId: f.repoId, branch: "work/ideas", repo, name: "data", dir, trunk: "main", ours: true };
	const home = git(f.hero, "symbolic-ref", "--short", "HEAD");
	const context = { dive: "abc123.ideas", diveId: "01a23e5e-0000-7000-8000-000000000000", home, version: "test" };
	return { f, hero, scope, dir, context };
}

/** A stand-in for gh that answers each call in turn and records it. */
function stub(...answers: { ok: boolean; text: string }[]): Gh & { calls: string[][] } {
	const calls: string[][] = [];
	const run = ((args: string[]) => {
		calls.push(args);
		return answers.shift() ?? { ok: false, text: "unexpected call" };
	}) as Gh & { calls: string[][] };
	run.calls = calls;
	return run;
}

test("off GitHub, guides opening a ready pull request and the crud input that records it, and records nothing (land-opens-prs)", () => {
	const { f, hero, scope, context } = landed("prs-guide", "git@gitlab.com:team/data.git");
	const run = stub();
	const outcomes = landPullRequests(hero, f.featId, [scope], context, run);
	assert.equal(run.calls.length, 0, "gh is asked only about a GitHub origin");
	assert.equal(outcomes.length, 1);
	const [outcome] = outcomes;
	assert.equal(outcome!.url, undefined);
	assert.match(outcome!.guidance![0]!, /^open a pull request from work\/ideas into main on git@gitlab\.com:team\/data\.git: https:\/\/gitlab\.com\/team\/data\/-\/merge_requests\/new\?merge_request\[source_branch\]=work\/ideas&merge_request\[target_branch\]=main$/);
	assert.equal(outcome!.guidance![1], `then record it: echo '${JSON.stringify({ [f.repoId]: { prs: ["<pull request URL>"] } })}' | nosedive crud ${f.featId} --scopes -`);
	assert.doesNotMatch(f.doc(f.featId), /prs:/);
	assert.deepEqual(describe(outcomes).slice(0, 1), ["- data: no pull request was opened or recorded"]);
});

test("guides a draft pull request when the repo doc's prs.draft is true (repo-prs-section)", () => {
	const { f, hero, scope, context } = landed("prs-draft", "/srv/data.git", { prs: { draft: true } });
	const [outcome] = landPullRequests(hero, f.featId, [scope], context, stub());
	assert.equal(outcome!.guidance![0], "open a pull request from work/ideas into main on /srv/data.git, as a draft");
});

test("on GitHub, opens a ready pull request from the work branch into trunk, appends its URL to the scope's prs, commits and pushes the hero (land-opens-prs)", () => {
	const { f, hero, scope, context } = landed("prs-open", "https://github.com/acme/data.git");
	const url = "https://github.com/acme/data/pull/7";
	const run = stub({ ok: true, text: "" }, { ok: true, text: url });
	const outcomes = landPullRequests(hero, f.featId, [scope], context, run);
	assert.deepEqual(outcomes, [{ scope: "data", url, recorded: true }]);
	assert.match(run.calls[0]!.join(" "), /^api repos\/acme\/data\/pulls\?state=open&head=acme:work\/ideas&base=main /);
	const made = run.calls[1]!;
	assert.deepEqual(made.slice(0, 4), ["api", "-X", "POST", "repos/acme/data/pulls"]);
	for (const field of ["head=work/ideas", "base=main", "draft=false", "title=ideas: Ideas"]) assert.ok(made.includes(field), `${field} in ${made.join(" ")}`);
	assert.match(f.doc(f.featId), /prs:\n\s+- https:\/\/github\.com\/acme\/data\/pull\/7/);
	assert.equal(git(f.hero, "log", "-1", "--format=%s"), "land(abc123.ideas): pull requests recorded");
	assert.equal(git(f.heroRemote, "rev-parse", context.home), git(f.hero, "rev-parse", "HEAD"), "the record is pushed with the hero's home");
	assert.deepEqual(describe(outcomes), [`- data: pull request ${url}, recorded in prs`]);
});

test("finds the open pull request rather than opening another, and does not record a URL prs already lists (scope-prs)", () => {
	const { f, hero, scope, context } = landed("prs-find", "git@github.com:acme/data.git");
	const url = "https://github.com/acme/data/pull/7";
	writeFileSync(join(f.hero, "kb", `${f.featId}.md`), f.doc(f.featId).replace("work-branch: work/ideas", `work-branch: work/ideas\n      prs:\n        - ${url}/`));
	git(f.hero, "commit", "-q", "-am", "record");
	const before = git(f.hero, "rev-parse", "HEAD");
	const run = stub({ ok: true, text: url });
	const outcomes = landPullRequests(hero, f.featId, [scope], context, run);
	assert.equal(run.calls.length, 1, "no pull request is opened when one is open");
	assert.deepEqual(outcomes, [{ scope: "data", url, recorded: false }]);
	assert.equal(git(f.hero, "rev-parse", "HEAD"), before, "nothing new to record, nothing committed");
});

test("falls back to guidance when gh fails, and says nothing for a scope whose work branch trunk already holds", () => {
	const { f, hero, scope, dir, context } = landed("prs-fallback", "https://github.com/acme/data");
	const [outcome] = landPullRequests(hero, f.featId, [scope], context, stub({ ok: false, text: "gh: not found" }));
	assert.match(outcome!.guidance![0]!, /: https:\/\/github\.com\/acme\/data\/compare\/main\.\.\.work\/ideas\?expand=1$/);
	git(dir, "push", "-q", "origin", "HEAD:refs/heads/main");
	assert.deepEqual(landPullRequests(hero, f.featId, [scope], context, stub()), [], "a squashed or merged work branch needs no pull request");
});
