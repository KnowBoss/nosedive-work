import type { ActionCall } from "nosedive-core";
import { i24460c8542a25690b88ab2f5f1ba80da } from "./i24460c8542a25690b88ab2f5f1ba80da.ts";
import { iec72a925280b571fac02aa752a93441c } from "./iec72a925280b571fac02aa752a93441c.ts";

export async function i01a245f077c27b4fab65c79957dab22c(call: ActionCall): Promise<void> {
	switch (call.usage) {
		case "u24460c8542a25690b88ab2f5f1ba80da": // +before land core:repo
			return i24460c8542a25690b88ab2f5f1ba80da(call.gate!);
		case "uec72a925280b571fac02aa752a93441c": // +after land core:repo
			return iec72a925280b571fac02aa752a93441c(call.gate!);
		default:
			throw new Error(`pull-request has no impl for ${call.usage}`);
	}
}
