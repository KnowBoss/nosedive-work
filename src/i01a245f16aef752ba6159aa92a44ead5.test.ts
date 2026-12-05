import assert from "node:assert/strict";
import { test } from "node:test";
import { git, landScope } from "../test/harness.ts";
import { changesTrunk, i01a245f16aef752ba6159aa92a44ead5 as githubOf } from "./i01a245f16aef752ba6159aa92a44ead5.ts";

test("reads a github.com origin in each spelling, and no other host", () => {
	for (const origin of ["https://github.com/acme/data.git", "https://github.com/acme/data", "https://github.com/acme/data/", "git@github.com:acme/data.git", "ssh://git@github.com/acme/data.git", "ssh://git@github.com:22/acme/data"]) {
		assert.deepEqual(githubOf(origin), { owner: "acme", repo: "data" }, origin);
	}
	for (const origin of ["git@gitlab.com:acme/data.git", "https://github.com.evil.example/acme/data", "https://github.com/acme", "/srv/data.git", ""]) assert.equal(githubOf(origin), undefined, origin);
});

test("work that trunk lacks changes it, and work trunk already holds does not, as the tip or as origin's branch", () => {
	const ahead = landScope("pr-helper-ahead", { pushed: true });
	assert.equal(changesTrunk(ahead.scope, "HEAD"), true);
	assert.equal(changesTrunk(ahead.scope, "origin/work/ideas"), true);
	git(ahead.dir, "push", "-q", "origin", "HEAD:refs/heads/main");
	assert.equal(changesTrunk(ahead.scope, "HEAD"), false, "merged into trunk");
	assert.equal(changesTrunk(ahead.scope, "origin/work/ideas"), false);
	const level = landScope("pr-helper-level", { pushed: true, changes: false });
	assert.equal(changesTrunk(level.scope, "origin/work/ideas"), false);
});

test("a trunk that cannot be fetched is an error, not a guess", () => {
	const { scope } = landScope("pr-helper-fetch");
	assert.throws(() => changesTrunk({ ...scope, trunk: "gone" }, "HEAD"), /cannot fetch origin\/gone/);
});
