import type { ActionCall } from "nosedive-core";
import { if0ed8f0faac3538991753f4f2ae44a79 } from "./if0ed8f0faac3538991753f4f2ae44a79.ts";
import { i51f1d19fdddd505e8c4b1c2f87efed97 } from "./i51f1d19fdddd505e8c4b1c2f87efed97.ts";

export async function i01a1b45b04a079a494fed25a3665456d(call: ActionCall): Promise<void> {
	switch (call.usage) {
		case "uf0ed8f0faac3538991753f4f2ae44a79": // +before crud dive
			return if0ed8f0faac3538991753f4f2ae44a79(call.gate!);
		case "u51f1d19fdddd505e8c4b1c2f87efed97": // +after crud dive
			return i51f1d19fdddd505e8c4b1c2f87efed97(call.gate!);
		default:
			throw new Error(`dive-shape has no impl for ${call.usage}`);
	}
}
