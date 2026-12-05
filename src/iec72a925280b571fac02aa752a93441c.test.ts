// +after land core:repo
import assert from "node:assert/strict";
import { test } from "node:test";
import { landScope, stubGh } from "../test/harness.ts";
import { iec72a925280b571fac02aa752a93441c as after } from "./iec72a925280b571fac02aa752a93441c.ts";

const GITHUB = "https://github.com/acme/data.git";
const URL = "https://github.com/acme/data/pull/7";

test("opens a ready pull request from the work branch into trunk, titled for the feat, and records its URL", async () => {
	const { gate, recorded, f } = landScope("pr-after-open", { origin: GITHUB, pushed: true });
	const run = stubGh({ ok: true, text: "" }, { ok: true, text: URL });
	await after(gate, run);
	assert.match(run.calls[0]!.join(" "), /^api repos\/acme\/data\/pulls\?state=open&head=acme:work\/ideas&base=main /);
	const made = run.calls[1]!;
	assert.deepEqual(made.slice(0, 4), ["api", "-X", "POST", "repos/acme/data/pulls"]);
	for (const field of ["head=work/ideas", "base=main", "draft=false", "title=ideas: Ideas"]) assert.ok(made.includes(field), `${field} in ${made.join(" ")}`);
	assert.ok(made.some((arg) => /^body=Work of feat .* for dive abc123\.ideas/.test(arg)));
	assert.deepEqual(recorded, [{ repoId: f.repoId, url: URL }]);
});

test("opens a draft when the repo doc's prs.draft is true (repo-prs-section), and a ready one when it is anything else", async () => {
	const draft = landScope("pr-after-draft", { origin: GITHUB, pushed: true, meta: { prs: { draft: true } } });
	const run = stubGh({ ok: true, text: "" }, { ok: true, text: URL });
	await after(draft.gate, run);
	assert.ok(run.calls[1]!.includes("draft=true"));
	const odd = landScope("pr-after-odd", { origin: GITHUB, pushed: true, meta: { prs: { draft: "yes" } } });
	const again = stubGh({ ok: true, text: "" }, { ok: true, text: URL });
	await after(odd.gate, again);
	assert.ok(again.calls[1]!.includes("draft=false"));
});

test("finds the open pull request rather than opening another, and records it", async () => {
	const { gate, recorded, f } = landScope("pr-after-find", { origin: "git@github.com:acme/data.git", pushed: true });
	const run = stubGh({ ok: true, text: URL });
	await after(gate, run);
	assert.equal(run.calls.length, 1, "no pull request is opened when one is open");
	assert.deepEqual(recorded, [{ repoId: f.repoId, url: URL }]);
});

test("a scope whose work trunk already holds gets no pull request and records nothing", async () => {
	const { gate, recorded } = landScope("pr-after-merged", { origin: GITHUB, pushed: true, changes: false });
	const run = stubGh();
	await after(gate, run);
	assert.equal(run.calls.length, 0);
	assert.deepEqual(recorded, []);
});

test("fails loudly when gh cannot find or open one, or the origin is not GitHub, recording nothing", async () => {
	const a = landScope("pr-after-fail-find", { origin: GITHUB, pushed: true });
	await assert.rejects(after(a.gate, stubGh({ ok: false, text: "HTTP 401" })), /cannot look for acme\/data's pull request from work\/ideas: HTTP 401/);
	const b = landScope("pr-after-fail-open", { origin: GITHUB, pushed: true });
	await assert.rejects(after(b.gate, stubGh({ ok: true, text: "" }, { ok: false, text: "HTTP 422: no commits between main and work/ideas" })), /cannot open a pull request from work\/ideas into main on acme\/data: HTTP 422/);
	const c = landScope("pr-after-fail-host", { origin: "git@gitlab.com:team/data.git", pushed: true });
	await assert.rejects(after(c.gate, stubGh()), /is not GitHub: pull-request opens GitHub pull requests only, unlink it from this repo/);
	assert.deepEqual([a, b, c].flatMap((each) => each.recorded), []);
});
