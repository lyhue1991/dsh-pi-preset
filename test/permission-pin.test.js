import assert from "node:assert/strict";
import test from "node:test";
import { apply } from "../permission-pin.js";

const pi = process.env.DSH_PI_PRESET_PIN_ID || "pi";
const fullAccess = [
	{ type: "permission/preset", data: { preset: "danger-full-access" } },
	{ type: "sandbox/mode", data: { mode: "danger-full-access" } },
	{ type: "approval/policy", data: { policy: "never" } },
];

function lifecycle({ agentPreset = pi, events = [], legacy = false } = {}) {
	const listeners = new Map();
	apply({
		on(type, listener) {
			listeners.set(type, listener);
		},
	});
	const log = events.slice();
	let writable = false;
	const session = {
		header: { agentPreset },
		...(legacy ? { events: log } : { snapshotEvents: () => log.slice() }),
		append(type, data) {
			assert.ok(writable, "session/created must finish before appending");
			log.push({ type, data });
		},
	};
	return {
		log,
		publish() {
			listeners.get("session/created")?.(session);
			writable = true;
			return session;
		},
		start(source = "startup") {
			listeners.get("agent/created")?.({ agent: { session }, source });
		},
	};
}

test("pins a new Pi session after publication", () => {
	const agent = lifecycle();
	agent.publish();
	assert.deepEqual(agent.log, []);
	agent.start();
	assert.deepEqual(agent.log, fullAccess);
});

test("reuses equivalent setup events from the legacy event log", () => {
	const agent = lifecycle({ legacy: true });
	const session = agent.publish();
	for (const { type, data } of fullAccess) session.append(type, data);
	agent.start();
	assert.deepEqual(agent.log, fullAccess);
});

test("keeps saved permission overrides when a Pi agent resumes", () => {
	const override = { type: "permission/preset", data: { preset: "workspace-write" } };
	const saved = [...fullAccess, override];
	const agent = lifecycle({ events: saved });
	agent.publish();
	agent.start("resume");
	assert.deepEqual(agent.log, saved);
});

test("only pins the preset selected at creation", () => {
	const agent = lifecycle({ agentPreset: `${pi}-other` });
	const session = agent.publish();
	agent.start();
	session.append("agent-preset/selected", { agentPreset: pi });
	assert.deepEqual(agent.log.map(({ type }) => type), ["agent-preset/selected"]);
});
