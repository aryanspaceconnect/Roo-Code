import type { ProviderSettings } from "@roo-code/types"

import type { RouterModels } from "@/ui/store.js"

import { DEFAULT_CONTEXT_WINDOW, getContextWindow } from "../context-window.js"

describe("getContextWindow", () => {
	it("falls back to the default when router models or configuration are missing", () => {
		expect(getContextWindow(null, null)).toBe(DEFAULT_CONTEXT_WINDOW)
		expect(getContextWindow(null, { apiProvider: "anthropic", apiModelId: "claude" })).toBe(DEFAULT_CONTEXT_WINDOW)
		expect(getContextWindow({ anthropic: { claude: { contextWindow: 1000 } } }, null)).toBe(DEFAULT_CONTEXT_WINDOW)
	})

	it("falls back to the default when the provider or model id is missing", () => {
		const routerModels: RouterModels = { anthropic: { claude: { contextWindow: 1000 } } }

		expect(getContextWindow(routerModels, {})).toBe(DEFAULT_CONTEXT_WINDOW)
		expect(getContextWindow(routerModels, { apiProvider: "anthropic" })).toBe(DEFAULT_CONTEXT_WINDOW)
	})

	it("falls back to the default for unknown providers and models", () => {
		const routerModels: RouterModels = { anthropic: { claude: { contextWindow: 1000 } } }

		expect(getContextWindow(routerModels, { apiProvider: "gemini", apiModelId: "gemini-pro" })).toBe(
			DEFAULT_CONTEXT_WINDOW,
		)
		expect(getContextWindow(routerModels, { apiProvider: "anthropic", apiModelId: "unknown" })).toBe(
			DEFAULT_CONTEXT_WINDOW,
		)
	})

	it("falls back to the default when the model has no context window", () => {
		const routerModels: RouterModels = { anthropic: { claude: {} } }

		expect(getContextWindow(routerModels, { apiProvider: "anthropic", apiModelId: "claude" })).toBe(
			DEFAULT_CONTEXT_WINDOW,
		)
	})

	it("returns the context window for the configured model", () => {
		const routerModels: RouterModels = { anthropic: { claude: { contextWindow: 123_456 } } }

		expect(getContextWindow(routerModels, { apiProvider: "anthropic", apiModelId: "claude" })).toBe(123_456)
	})

	it.each<[string, ProviderSettings]>([
		["openrouter", { apiProvider: "openrouter", openRouterModelId: "model-id" }],
		["ollama", { apiProvider: "ollama", ollamaModelId: "model-id" }],
		["lmstudio", { apiProvider: "lmstudio", lmStudioModelId: "model-id" }],
		["openai", { apiProvider: "openai", openAiModelId: "model-id" }],
		["requesty", { apiProvider: "requesty", requestyModelId: "model-id" }],
		["unbound", { apiProvider: "unbound", unboundModelId: "model-id" }],
		["litellm", { apiProvider: "litellm", litellmModelId: "model-id" }],
		["vercel-ai-gateway", { apiProvider: "vercel-ai-gateway", vercelAiGatewayModelId: "model-id" }],
	])("resolves the provider-specific model id field for %s", (provider, apiConfiguration) => {
		const routerModels: RouterModels = { [provider]: { "model-id": { contextWindow: 64_000 } } }

		expect(getContextWindow(routerModels, apiConfiguration)).toBe(64_000)
	})

	it("ignores the provider-specific field when the provider does not match", () => {
		const routerModels: RouterModels = { anthropic: { "model-id": { contextWindow: 64_000 } } }

		expect(getContextWindow(routerModels, { apiProvider: "anthropic", openRouterModelId: "model-id" })).toBe(
			DEFAULT_CONTEXT_WINDOW,
		)
	})
})
