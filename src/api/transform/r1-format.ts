import { convertToReasoningContentFormat, type ReasoningAssistantMessage } from "./reasoning-content-format"

/**
 * Extended assistant message type to support DeepSeek's interleaved thinking.
 */
export type DeepSeekAssistantMessage = ReasoningAssistantMessage

/**
 * Converts Anthropic messages to OpenAI format while merging consecutive messages with the same
 * role. This is required for DeepSeek Reasoner, which does not support successive messages with
 * the same role and drops reasoning_content when it sees a user message.
 */
export const convertToR1Format = convertToReasoningContentFormat
