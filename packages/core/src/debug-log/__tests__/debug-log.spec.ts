// npx vitest run packages/core/src/debug-log/__tests__/debug-log.spec.ts

import * as fs from "fs"
import * as os from "os"
import * as path from "path"

import { DebugLogger, debugLog, providerDebugLog, setDebugLogEnabled } from "../index.js"

vi.mock("fs", () => ({
	existsSync: vi.fn(() => true),
	mkdirSync: vi.fn(),
	appendFileSync: vi.fn(),
}))

const mockedFs = vi.mocked(fs)

const expectedLogPath = path.join(os.homedir(), ".roo", "cli-debug.log")

const lastEntry = () => String(mockedFs.appendFileSync.mock.calls.at(-1)?.[1])

describe("debugLog", () => {
	beforeEach(() => {
		vi.clearAllMocks()
		mockedFs.existsSync.mockReturnValue(true)
		setDebugLogEnabled(true)
	})

	afterEach(() => {
		setDebugLogEnabled(false)
	})

	it("does not write anything while disabled", () => {
		setDebugLogEnabled(false)

		debugLog("message")

		expect(mockedFs.appendFileSync).not.toHaveBeenCalled()
	})

	it("appends a timestamped entry to the log file", () => {
		debugLog("message")

		expect(mockedFs.appendFileSync).toHaveBeenCalledTimes(1)
		expect(mockedFs.appendFileSync.mock.calls[0]![0]).toBe(expectedLogPath)
		expect(lastEntry()).toMatch(/^\[\d{4}-\d{2}-\d{2}T[\d:.]+Z\] message\n$/)
	})

	it("serializes data as pretty printed JSON", () => {
		debugLog("message", { mode: "code" })

		expect(lastEntry()).toContain('message: {\n  "mode": "code"\n}\n')
	})

	it("creates the log directory only when it is missing", () => {
		debugLog("message")
		expect(mockedFs.mkdirSync).not.toHaveBeenCalled()

		mockedFs.existsSync.mockReturnValue(false)
		debugLog("message")

		expect(mockedFs.mkdirSync).toHaveBeenCalledWith(path.dirname(expectedLogPath), { recursive: true })
	})

	it("swallows filesystem errors", () => {
		mockedFs.appendFileSync.mockImplementation(() => {
			throw new Error("EACCES")
		})

		expect(() => debugLog("message")).not.toThrow()
	})
})

describe("DebugLogger", () => {
	beforeEach(() => {
		vi.clearAllMocks()
		mockedFs.existsSync.mockReturnValue(true)
		setDebugLogEnabled(true)
	})

	afterEach(() => {
		setDebugLogEnabled(false)
	})

	it("prefixes messages with the component name", () => {
		const logger = new DebugLogger("ClineProvider")

		logger.debug("switched mode")
		expect(lastEntry()).toContain("[ClineProvider] switched mode")

		logger.info("switched mode")
		expect(lastEntry()).toContain("[ClineProvider] switched mode")

		logger.warn("slow")
		expect(lastEntry()).toContain("[ClineProvider] WARN: slow")

		logger.error("broken")
		expect(lastEntry()).toContain("[ClineProvider] ERROR: broken")

		expect(mockedFs.appendFileSync).toHaveBeenCalledTimes(4)
	})

	it("passes data through to the log entry", () => {
		new DebugLogger("ClineProvider").error("broken", { code: 42 })

		expect(lastEntry()).toContain('[ClineProvider] ERROR: broken: {\n  "code": 42\n}')
	})

	it("exposes a provider settings logger", () => {
		providerDebugLog.debug("configured")

		expect(lastEntry()).toContain("[ProviderSettings] configured")
	})
})
