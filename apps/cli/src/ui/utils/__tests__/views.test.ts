import type { PendingAsk, TUIMessage } from "../../types.js"
import { getView } from "../views.js"

const message = (overrides: Partial<TUIMessage> & Pick<TUIMessage, "role">): TUIMessage => ({
	id: "1",
	content: "",
	...overrides,
})

const ask = (type: PendingAsk["type"]): PendingAsk => ({ id: "ask-1", type, content: "" })

describe("getView", () => {
	it("returns UserInput for a followup ask", () => {
		expect(getView([message({ role: "assistant" })], ask("followup"), true)).toBe("UserInput")
	})

	it("returns UserInput for any other pending ask", () => {
		expect(getView([message({ role: "user" })], ask("tool"), true)).toBe("UserInput")
		expect(getView([message({ role: "user" })], ask("command"), false)).toBe("UserInput")
	})

	it("returns UserInput when there are no messages", () => {
		expect(getView([], null, false)).toBe("UserInput")
		expect(getView([], null, true)).toBe("UserInput")
	})

	it("returns AgentResponse while waiting on the last user message", () => {
		expect(getView([message({ role: "assistant" }), message({ role: "user", id: "2" })], null, false)).toBe(
			"AgentResponse",
		)
	})

	it("returns ToolUse when the last assistant message has pending tool calls", () => {
		expect(getView([message({ role: "assistant", hasPendingToolCalls: true })], null, false)).toBe("ToolUse")
	})

	it("returns AgentResponse for a streaming assistant message", () => {
		expect(getView([message({ role: "assistant" })], null, true)).toBe("AgentResponse")
	})

	it("returns UserInput for a completed assistant message", () => {
		expect(getView([message({ role: "assistant" })], null, false)).toBe("UserInput")
	})

	it("returns AgentResponse after a tool result", () => {
		expect(getView([message({ role: "tool" })], null, false)).toBe("AgentResponse")
	})

	it("returns Default for other message roles", () => {
		expect(getView([message({ role: "system" })], null, false)).toBe("Default")
		expect(getView([message({ role: "thinking" })], null, false)).toBe("Default")
	})
})
