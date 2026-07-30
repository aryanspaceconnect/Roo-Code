import OpenAI from "openai"

import type { ModelInfo } from "@roo-code/types"

import { calculateApiCostOpenAI } from "../../../shared/cost"
import type { ApiStream, ApiStreamUsageChunk } from "../../transform/stream"

/**
 * Maps an extended reasoning effort to the values accepted by the OpenAI Chat Completions API,
 * omitting unsupported ones.
 */
export function toChatCompletionsReasoningEffort(
	reasoningEffort: string | undefined,
): OpenAI.Chat.Completions.ChatCompletionCreateParamsStreaming["reasoning_effort"] | undefined {
	return (["low", "medium", "high"] as const).includes(reasoningEffort as any)
		? (reasoningEffort as OpenAI.Chat.Completions.ChatCompletionCreateParamsStreaming["reasoning_effort"])
		: undefined
}

/**
 * Builds a usage chunk with the cost computed from the model pricing.
 */
export function buildUsageChunk({
	modelInfo,
	inputTokens,
	outputTokens,
	cacheWriteTokens,
	cacheReadTokens,
}: {
	modelInfo?: ModelInfo
	inputTokens: number
	outputTokens: number
	cacheWriteTokens: number
	cacheReadTokens: number
}): ApiStreamUsageChunk {
	const { totalCost } = modelInfo
		? calculateApiCostOpenAI(modelInfo, inputTokens, outputTokens, cacheWriteTokens, cacheReadTokens)
		: { totalCost: 0 }

	return { type: "usage", inputTokens, outputTokens, cacheWriteTokens, cacheReadTokens, totalCost }
}

/**
 * Converts an OpenAI-compatible chat completion stream into `ApiStream` chunks, handling text,
 * reasoning content and partial native tool calls, then yields the usage chunk produced by
 * `processUsage` from the last usage payload seen.
 */
export async function* streamChatCompletion(
	stream: AsyncIterable<OpenAI.Chat.Completions.ChatCompletionChunk>,
	processUsage: (usage: OpenAI.CompletionUsage) => ApiStreamUsageChunk,
): ApiStream {
	let lastUsage: OpenAI.CompletionUsage | undefined = undefined

	for await (const chunk of stream) {
		const delta = chunk.choices[0]?.delta

		if (delta?.content) {
			yield { type: "text", text: delta.content }
		}

		if (delta && "reasoning_content" in delta && delta.reasoning_content) {
			yield { type: "reasoning", text: (delta.reasoning_content as string | undefined) || "" }
		}

		// Handle native tool calls
		if (delta && "tool_calls" in delta && Array.isArray(delta.tool_calls)) {
			for (const toolCall of delta.tool_calls) {
				yield {
					type: "tool_call_partial",
					index: toolCall.index,
					id: toolCall.id,
					name: toolCall.function?.name,
					arguments: toolCall.function?.arguments,
				}
			}
		}

		if (chunk.usage) {
			lastUsage = chunk.usage
		}
	}

	if (lastUsage) {
		yield processUsage(lastUsage)
	}
}
