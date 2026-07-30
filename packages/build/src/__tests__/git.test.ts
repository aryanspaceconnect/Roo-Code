// npx vitest run src/__tests__/git.test.ts

import { execSync } from "child_process"

import { getGitSha } from "../git.js"

vi.mock("child_process", () => ({ execSync: vi.fn() }))

const mockedExecSync = vi.mocked(execSync)

describe("getGitSha", () => {
	beforeEach(() => {
		vi.clearAllMocks()
	})

	it("returns the trimmed HEAD sha", () => {
		mockedExecSync.mockReturnValue(Buffer.from("0123456789abcdef0123456789abcdef01234567\n"))

		expect(getGitSha()).toBe("0123456789abcdef0123456789abcdef01234567")
		expect(mockedExecSync).toHaveBeenCalledWith("git rev-parse HEAD")
	})

	it("returns undefined when git fails", () => {
		mockedExecSync.mockImplementation(() => {
			throw new Error("not a git repository")
		})

		expect(getGitSha()).toBeUndefined()
	})
})
