import { safeJsonParse } from "../safeJsonParse.js"

describe("safeJsonParse", () => {
	let consoleErrorSpy: ReturnType<typeof vi.spyOn>

	beforeEach(() => {
		consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {})
	})

	afterEach(() => {
		consoleErrorSpy.mockRestore()
	})

	it("parses valid JSON", () => {
		expect(safeJsonParse<{ a: number }>('{"a":1}')).toEqual({ a: 1 })
		expect(safeJsonParse<number[]>("[1,2,3]")).toEqual([1, 2, 3])
		expect(safeJsonParse<number>("42")).toBe(42)
		expect(safeJsonParse<null>("null")).toBeNull()
	})

	it("returns the default value for empty input without logging", () => {
		expect(safeJsonParse(undefined)).toBeUndefined()
		expect(safeJsonParse(null, "fallback")).toBe("fallback")
		expect(safeJsonParse("", "fallback")).toBe("fallback")
		expect(consoleErrorSpy).not.toHaveBeenCalled()
	})

	it("returns the default value and logs for invalid JSON", () => {
		expect(safeJsonParse("{not json", { a: 1 })).toEqual({ a: 1 })
		expect(safeJsonParse("{not json")).toBeUndefined()
		expect(consoleErrorSpy).toHaveBeenCalledTimes(2)
		expect(consoleErrorSpy).toHaveBeenCalledWith("Error parsing JSON:", expect.any(SyntaxError))
	})
})
