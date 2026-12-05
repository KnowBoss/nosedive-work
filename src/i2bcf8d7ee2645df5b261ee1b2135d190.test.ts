// land [<dive>]
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { HookGateError } from "nosedive-core";
import type { LandExtra } from "./i2bcf8d7ee2645df5b261ee1b2135d190.ts";
import { if8cb5f3d6de95b8ea88d25f745af7b03 as jump } from "./if8cb5f3d6de95b8ea88d25f745af7b03.ts";
import { i0735c57383365d4ca5395ea24f5b0649 as pack } from "./i0735c57383365d4ca5395ea24f5b0649.ts";
import { i2bcf8d7ee2645df5b261ee1b2135d190 as land } from "./i2bcf8d7ee2645df5b261ee1b2135d190.ts";
import { fixture, git } from "../test/harness.ts";

const nosedive = "Co-Authored-By: nosedive test <noreply@nosedive.dev>";

test("stamps and pushes the work to its feat's branch and the hero's to its home between its jump and land records, deletes the dive's refs and branches, leaves the checkout detached and the hero home, and ends the dive", async () => {
	const f = fixture("land");
	await jump({ ref: f.featId }, f.ctx);
	const id = f.onDeck();
	for (const [file, trailer] of [["old.md", "Co-Authored-By: nosedive 0.0.1 <noreply@nosedive.dev>"], ["ann.md", "Co-Authored-By: Ann <ann@example.com>"]]) {
		writeFileSync(join(f.checkout, file), "x\n");
		git(f.checkout, "add", "-A");
		git(f.checkout, "commit", "-q", "-m", `add ${file}\n\n${trailer}`);
	}
	f.commit("idea.md", "an idea\n");
	const author = git(f.checkout, "log", "-1", "--format=%an %ae %aI");
	writeFileSync(join(f.hero, "kb", "note.md"), "a note\n");
	git(f.hero, "add", "-A");
	git(f.hero, "commit", "-q", "-m", "a note");
	await pack({}, f.ctx);
	git(f.remote, "update-ref", `refs/nosedive/dives/${f.heroId}/main/${id}`, git(f.checkout, "rev-parse", "HEAD"));
	assert.match(git(f.hero, "log", "-1", "--format=%s"), /^pack\([0-9a-f]{6}\.ideas\): diver@example\.com put it down$/);
	assert.equal(git(f.hero, "log", "-1", "--format=%(trailers:only,unfold)"), nosedive, "pack's record says nosedive made it");
	await jump({ ref: id }, f.ctx);

	await land({}, f.ctx);
	const head = git(f.checkout, "rev-parse", "HEAD");
	assert.equal(f.remoteRef("refs/heads/work/ideas"), head);
	const trailers = `Nosedive-Dive: ${id}\nNosedive-Feat: ${f.featId}\n${nosedive}`;
	assert.equal(git(f.checkout, "log", "-1", "--format=%(trailers:only,unfold)"), trailers);
	assert.equal(git(f.checkout, "log", "-1", "--format=%(trailers:only,unfold)", "HEAD~2"), `Co-Authored-By: nosedive 0.0.1 <noreply@nosedive.dev>\nNosedive-Dive: ${id}\nNosedive-Feat: ${f.featId}`, "a commit that has a nosedive co-author gets no second");
	assert.equal(git(f.checkout, "log", "-1", "--format=%(trailers:only,unfold)", "HEAD~1"), `Co-Authored-By: Ann <ann@example.com>\n${trailers}`, "another's does not stand in for it");
	assert.match(git(f.hero, "log", "-1", "--format=%s"), /^land\([0-9a-f]{6}\.ideas\): diver@example\.com landed it$/);
	assert.equal(git(f.hero, "log", "-1", "--format=%(trailers:only,unfold)"), nosedive);
	assert.equal(git(f.checkout, "log", "-1", "--format=%s"), "add idea.md");
	assert.equal(git(f.checkout, "log", "-1", "--format=%an %ae %aI"), author, "the same author");
	assert.equal(git(f.remote, "for-each-ref", "refs/nosedive"), "", "the dive's refs are gone, under its old name too");
	assert.equal(git(f.hero, "ls-remote", "origin", `refs/nosedive/${f.heroId}/dives/*`), "", "the hero's too");
	const trunk = git(f.hero, "ls-remote", "origin", "refs/heads/main").split("\t")[0];
	assert.equal(git(f.hero, "rev-parse", "HEAD"), trunk, "the hero's work and record are on trunk");
	assert.equal(git(f.hero, "log", "-1", "--format=%(trailers:only,unfold)", "HEAD^"), trailers, "the hero's work is stamped too");
	assert.match(git(f.hero, "log", "-1", "--format=%s", "HEAD~2"), /^jump\([0-9a-f]{6}\.ideas\): /, "bookended by the jump and land records");
	assert.equal(git(f.hero, "symbolic-ref", "--short", "HEAD"), "main", "the hero back home");
	assert.equal(git(f.hero, "branch", "--list", `nosedive-*-${id}`), "", "its dive branch gone");
	assert.match(f.doc(id), new RegExp(`\\nmeta:\\n {2}feat: [0-9a-f-]{36}\\n {2}outcome: landed\\n[^]*\\n## \\d{4}-\\d\\d-\\d\\dT[\\d:.]+Z landed\\n\\ndiver@example\\.com landed it\\.\\n\\n- data: pushed ${head.slice(0, 7)} to work/ideas\\n- hero: 1 commit onto main\\n$`));
	assert.doesNotMatch(f.doc(id), /ref:/, "its refs are gone, so is their record");
	assert.equal(spawnSync("git", ["symbolic-ref", "-q", "HEAD"], { cwd: f.checkout }).status, 1, "detached");
	assert.equal(git(f.checkout, "branch", "--list", `*/${id}`), "", "its branch is gone");

	await jump({ ref: f.plan() }, f.ctx);
	assert.equal(git(f.checkout, "rev-parse", "HEAD"), head, "a feat's dives stack on its branch");
});

test("refuses uncommitted changes, and a branch that moved past the work", async () => {
	const f = fixture("land-refusals");
	await jump({ ref: f.featId }, f.ctx);
	f.commit("idea.md", "an idea\n");
	writeFileSync(join(f.checkout, "draft.md"), "draft\n");
	await assert.rejects(land({}, f.ctx), /nothing was landed:\n {2}workspace\/data has uncommitted changes: commit them first/);
	git(f.checkout, "clean", "-qf");

	const other = join(f.hero, "..", "other");
	git(f.hero, "clone", "-q", f.remote, other);
	git(other, "-c", "user.name=O", "-c", "user.email=o@example.com", "commit", "-q", "--allow-empty", "-m", "theirs");
	git(other, "push", "-q", "origin", "HEAD:refs/heads/work/ideas");
	await assert.rejects(land({}, f.ctx), new RegExp(`work/ideas in data has moved to \\w{7}, which this dive's work does not contain: pack, then jump ${f.onDeck()}`));
	assert.equal(f.remoteRef("refs/heads/work/ideas"), git(other, "rev-parse", "HEAD"));
});

const esc = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** A stand-in for core's hook-gate runner: hands each call to `on`, which may throw as a gate does. */
function hooks(on: (when: "before" | "after", extra: LandExtra) => void) {
	const calls: { sect: string; when: string; docs: number; extra: LandExtra }[] = [];
	const run = (async (sect: string, when: "before" | "after", docs: unknown[], _ctx: unknown, extra: unknown) => {
		calls.push({ sect, when, docs: docs.length, extra: extra as LandExtra });
		on(when, extra as LandExtra);
	}) as never;
	return { run, calls };
}

test("runs the land hook gates with the repo docs and extra before it pushes, and a gate's throw refuses the land with nothing pushed (land-hook-gates)", async () => {
	const f = fixture("land-before-gate");
	await jump({ ref: f.featId }, f.ctx);
	const id = f.onDeck();
	f.commit("idea.md", "an idea\n");
	const tip = git(f.checkout, "rev-parse", "HEAD");
	const gate = hooks((when) => {
		if (when === "before") throw new HookGateError("land", "before", "pull-request", "no push access to acme/data");
	});
	const refs = () => git(f.remote, "for-each-ref", "refs/heads", "refs/nosedive");
	const held = [refs(), git(f.heroRemote, "for-each-ref")];
	await assert.rejects(land({}, f.ctx, gate.run), /^Error: nothing was landed, and the dive stays on deck: pull-request refused it: no push access to acme\/data$/);
	assert.deepEqual(gate.calls.map(({ sect, when, docs }) => [sect, when, docs]), [["land", "before", 1]], "only the before gates ran");
	const { extra } = gate.calls[0]!;
	assert.deepEqual(extra.scopes, [{ repoId: f.repoId, name: "data", dir: f.checkout, branch: "work/ideas", trunk: "main", origin: f.remote }]);
	assert.deepEqual(extra.feat, { id: f.featId, name: "ideas", gist: "Ideas" });
	assert.equal(extra.dive.id, id);
	assert.deepEqual([refs(), git(f.heroRemote, "for-each-ref")], held, "nothing was pushed");
	assert.equal(git(f.checkout, "rev-parse", "HEAD"), tip);
	assert.equal(f.onDeck(), id, "the dive stays on deck");
	await land({}, f.ctx, hooks(() => {}).run);
	assert.equal(f.remoteRef("refs/heads/work/ideas"), git(f.checkout, "rev-parse", "HEAD"), "once the gates pass, the land goes");
});

test("a gate after the push that throws is reported loudly and fails the command, the land standing (land-hook-gates)", async () => {
	const f = fixture("land-after-gate");
	await jump({ ref: f.featId }, f.ctx);
	const id = f.onDeck();
	f.commit("idea.md", "an idea\n");
	const gate = hooks((when) => {
		if (when === "after") throw new HookGateError("land", "after", "pull-request", "gh is not installed");
	});
	await assert.rejects(land({}, f.ctx, gate.run), /landed .*, but an after gate failed/);
	assert.deepEqual(gate.calls.map(({ when }) => when), ["before", "after"]);
	assert.match(f.err.join("\n"), /is landed, and what was pushed stands, but a gate after the land failed:\n {2}pull-request threw: gh is not installed/);
	assert.match(f.out.join("\n"), /^landed /m);
	assert.ok(f.remoteRef("refs/heads/work/ideas"), "the work is pushed");
	assert.match(f.doc(id), /outcome: landed/);
	assert.equal(git(f.hero, "symbolic-ref", "--short", "HEAD"), "main");
});

test("records each URL a gate hands to extra.record in the feat's scope prs, once, as one commit pushed with the hero (land-hook-gates, scope-prs)", async () => {
	const f = fixture("land-record");
	await jump({ ref: f.featId }, f.ctx);
	f.commit("idea.md", "an idea\n");
	const url = "https://github.com/acme/data/pull/7";
	const gate = hooks((when, extra) => {
		if (when !== "after") return;
		extra.record(f.repoId, url);
		extra.record(f.repoId, `${url}/`);
	});
	await land({}, f.ctx, gate.run);
	assert.match(f.doc(f.featId), new RegExp(`work-branch: work/ideas\n {6}prs:\n {8}- ${esc(url)}\nlinks:`));
	assert.equal(f.doc(f.featId).split(url).length, 2, "listed once");
	assert.match(git(f.hero, "log", "-1", "--format=%s"), /^land\([0-9a-f]{6}\.ideas\): pull requests recorded$/);
	assert.equal(git(f.heroRemote, "rev-parse", "main"), git(f.hero, "rev-parse", "HEAD"), "pushed with the hero's home");
	assert.match(f.out.join("\n"), new RegExp(`- data: pull request ${esc(url)}, recorded in prs`));

	// A land of a later dive that finds the same pull request records nothing new.
	await jump({ ref: f.plan() }, f.ctx);
	f.commit("more.md", "more\n");
	const before = git(f.hero, "rev-parse", "HEAD");
	await land({}, f.ctx, gate.run);
	assert.equal(f.doc(f.featId).split(url).length, 2);
	assert.doesNotMatch(git(f.hero, "log", "-1", "--format=%s"), /pull requests recorded/);
	assert.notEqual(git(f.hero, "rev-parse", "HEAD"), before);
});
