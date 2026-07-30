import { convertToReasoningContentFormat, type ReasoningAssistantMessage } from "./reasoning-content-format"

/**
 * Extended assistant message type to support Z.ai's interleaved thinking.
 */
export type ZAiAssistantMessage = ReasoningAssistantMessage

/**
 * Converts Anthropic messages to OpenAI format optimized for Z.ai's GLM thinking mode, preserving
 * reasoning_content on assistant messages across tool call continuations.
 */
export const convertToZAiFormat = convertToReasoningContentFormat
