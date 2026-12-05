// +before land core:repo
import assert from "node:assert/strict";
import { test } from "node:test";
import { landScope, stubGh } from "../test/harness.ts";
import { i24460c8542a25690b88ab2f5f1ba80da as before } from "./i24460c8542a25690b88ab2f5f1ba80da.ts";

const GITHUB = "https://github.com/acme/data.git";
const signedIn = { ok: true, text: "Logged in to github.com" };

test("passes for a GitHub origin with gh signed in and push access, asking gh before anything is opened", async () => {
	const { gate } = landScope("pr-before-ok", { origin: GITHUB });
	const run = stubGh(signedIn, { ok: true, text: "true" });
	await before(gate, run);
	assert.deepEqual(run.calls, [["auth", "status", "--hostname", "github.com"], ["api", "repos/acme/data", "--jq", ".permissions.push"]]);
});

test("refuses a work branch that would change trunk when gh is not signed in or not installed, naming gh auth login", async () => {
	const { gate } = landScope("pr-before-login", { origin: GITHUB });
	await assert.rejects(before(gate, stubGh({ ok: false, text: "You are not logged into any GitHub hosts" })), /cannot open a pull request for acme\/data: gh is not signed in to github\.com; run `gh auth login`/);
	await assert.rejects(before(gate, stubGh({ ok: false, text: "gh is not installed" })), /cannot open a pull request for acme\/data: gh is not installed; run `gh auth login`/);
});

test("refuses when the signed-in account has no push access to the repo, or cannot see it", async () => {
	const { gate } = landScope("pr-before-access", { origin: "git@github.com:acme/data.git" });
	await assert.rejects(before(gate, stubGh(signedIn, { ok: true, text: "false" })), /cannot open a pull request for acme\/data: no push access to acme\/data/);
	await assert.rejects(before(gate, stubGh(signedIn, { ok: false, text: "gh: Not Found (HTTP 404)" })), /cannot open a pull request for acme\/data: gh cannot read it \(gh: Not Found \(HTTP 404\)\)/);
});

test("refuses an origin that is not GitHub, saying to unlink the gate, without asking gh", async () => {
	for (const origin of ["git@gitlab.com:team/data.git", "/srv/data.git", "https://github.example.com/acme/data.git"]) {
		const { gate } = landScope("pr-before-host", { origin });
		const run = stubGh();
		await assert.rejects(before(gate, run), /data's origin .* is not GitHub: pull-request opens GitHub pull requests only, unlink it from this repo/);
		assert.equal(run.calls.length, 0);
	}
});

test("does nothing for a scope whose work branch would not change trunk, whatever its origin or gh", async () => {
	const { gate } = landScope("pr-before-nothing", { origin: "git@gitlab.com:team/data.git", changes: false });
	const run = stubGh();
	await before(gate, run);
	assert.equal(run.calls.length, 0);
});

test("does nothing for a scope land does not push, or one it holds no gate extra for", async () => {
	const { gate, extra } = landScope("pr-before-other", { origin: "/srv/data.git" });
	extra.scopes.length = 0;
	await before(gate, stubGh());
	await assert.rejects(before({ ...(gate as object), extra: undefined } as never, stubGh()), /pull-request is a land gate/);
});
