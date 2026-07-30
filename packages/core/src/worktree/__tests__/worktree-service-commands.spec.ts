// npx vitest run packages/core/src/worktree/__tests__/worktree-service-commands.spec.ts

import { exec, execFile } from "child_process"

import { WorktreeService, worktreeService } from "../worktree-service.js"

vi.mock("child_process", () => {
	const promisifyCustom = Symbol.for("nodejs.util.promisify.custom")

	// `promisify` unwraps the `promisify.custom` implementation, which is what the
	// real `exec`/`execFile` provide to resolve with `{ stdout, stderr }`.
	const exec = vi.fn()
	Object.defineProperty(exec, promisifyCustom, {
		value: (command: string, options?: unknown) => exec(command, options),
	})

	const execFile = vi.fn()
	Object.defineProperty(execFile, promisifyCustom, {
		value: (file: string, args?: unknown, options?: unknown) => execFile(file, args, options),
	})

	return { exec, execFile }
})

const mockedExec = vi.mocked(exec)
const mockedExecFile = vi.mocked(execFile)

const ok = (stdout = "") => Promise.resolve({ stdout, stderr: "" })

const WORKTREE_LIST = `worktree /repo
HEAD abc123
branch refs/heads/main

worktree /repo-feature
HEAD def456
branch refs/heads/feature
`

describe("WorktreeService git commands", () => {
	let service: WorktreeService

	beforeEach(() => {
		vi.clearAllMocks()
		service = new WorktreeService()
		mockedExec.mockReturnValue(ok() as never)
		mockedExecFile.mockReturnValue(ok() as never)
	})

	describe("checkGitInstalled", () => {
		it("returns true when git responds", async () => {
			await expect(service.checkGitInstalled()).resolves.toBe(true)
			expect(mockedExec).toHaveBeenCalledWith("git --version", undefined)
		})

		it("returns false when git is missing", async () => {
			mockedExec.mockReturnValue(Promise.reject(new Error("not found")) as never)
			await expect(service.checkGitInstalled()).resolves.toBe(false)
		})
	})

	describe("checkGitRepo", () => {
		it("returns true inside a repository", async () => {
			await expect(service.checkGitRepo("/repo")).resolves.toBe(true)
			expect(mockedExec).toHaveBeenCalledWith("git rev-parse --git-dir", { cwd: "/repo" })
		})

		it("returns false outside a repository", async () => {
			mockedExec.mockReturnValue(Promise.reject(new Error("not a git repository")) as never)
			await expect(service.checkGitRepo("/tmp")).resolves.toBe(false)
		})
	})

	describe("getGitRootPath / getCurrentWorktreePath", () => {
		it("returns the trimmed top level path", async () => {
			mockedExec.mockReturnValue(ok("/repo\n") as never)

			await expect(service.getGitRootPath("/repo/src")).resolves.toBe("/repo")
			await expect(service.getCurrentWorktreePath("/repo/src")).resolves.toBe("/repo")
			expect(mockedExec).toHaveBeenCalledWith("git rev-parse --show-toplevel", { cwd: "/repo/src" })
		})

		it("returns null on failure", async () => {
			mockedExec.mockReturnValue(Promise.reject(new Error("fatal")) as never)

			await expect(service.getGitRootPath("/tmp")).resolves.toBeNull()
			await expect(service.getCurrentWorktreePath("/tmp")).resolves.toBeNull()
		})
	})

	describe("getCurrentBranch", () => {
		it("returns the branch name", async () => {
			mockedExec.mockReturnValue(ok("main\n") as never)
			await expect(service.getCurrentBranch("/repo")).resolves.toBe("main")
		})

		it("returns null for a detached HEAD", async () => {
			mockedExec.mockReturnValue(ok("HEAD\n") as never)
			await expect(service.getCurrentBranch("/repo")).resolves.toBeNull()
		})

		it("returns null on failure", async () => {
			mockedExec.mockReturnValue(Promise.reject(new Error("fatal")) as never)
			await expect(service.getCurrentBranch("/repo")).resolves.toBeNull()
		})
	})

	describe("listWorktrees", () => {
		it("parses the porcelain output", async () => {
			mockedExec.mockReturnValue(ok(WORKTREE_LIST) as never)

			const worktrees = await service.listWorktrees("/repo")

			expect(mockedExec).toHaveBeenCalledWith("git worktree list --porcelain", { cwd: "/repo" })
			expect(worktrees.map((wt) => wt.branch)).toEqual(["main", "feature"])
			expect(worktrees[0]!.isCurrent).toBe(true)
		})

		it("returns an empty list on failure", async () => {
			mockedExec.mockReturnValue(Promise.reject(new Error("fatal")) as never)
			await expect(service.listWorktrees("/repo")).resolves.toEqual([])
		})
	})

	describe("createWorktree", () => {
		beforeEach(() => {
			mockedExec.mockReturnValue(ok(WORKTREE_LIST) as never)
		})

		it("creates a new branch from a base branch", async () => {
			const result = await service.createWorktree("/repo", {
				path: "/repo-feature",
				branch: "feature",
				baseBranch: "main",
				createNewBranch: true,
			})

			expect(mockedExecFile).toHaveBeenCalledWith(
				"git",
				["worktree", "add", "-b", "feature", "/repo-feature", "main"],
				{ cwd: "/repo" },
			)
			expect(result.success).toBe(true)
			expect(result.message).toBe("Worktree created at /repo-feature")
			expect(result.worktree?.branch).toBe("feature")
		})

		it("creates a new branch without a base branch", async () => {
			await service.createWorktree("/repo", { path: "/repo-feature", branch: "feature", createNewBranch: true })

			expect(mockedExecFile).toHaveBeenCalledWith("git", ["worktree", "add", "-b", "feature", "/repo-feature"], {
				cwd: "/repo",
			})
		})

		it("checks out an existing branch", async () => {
			await service.createWorktree("/repo", { path: "/repo-feature", branch: "feature" })

			expect(mockedExecFile).toHaveBeenCalledWith("git", ["worktree", "add", "/repo-feature", "feature"], {
				cwd: "/repo",
			})
		})

		it("creates a detached worktree when no branch is given", async () => {
			const result = await service.createWorktree("/repo", { path: "/repo-detached" })

			expect(mockedExecFile).toHaveBeenCalledWith("git", ["worktree", "add", "--detach", "/repo-detached"], {
				cwd: "/repo",
			})
			expect(result.worktree).toBeUndefined()
		})

		it("reports failures", async () => {
			mockedExecFile.mockReturnValue(Promise.reject(new Error("path already exists")) as never)

			await expect(service.createWorktree("/repo", { path: "/repo-feature" })).resolves.toEqual({
				success: false,
				message: "Failed to create worktree: path already exists",
			})
		})

		it("stringifies non-error rejections", async () => {
			mockedExecFile.mockReturnValue(Promise.reject("boom") as never)

			const result = await service.createWorktree("/repo", { path: "/repo-feature" })

			expect(result.message).toBe("Failed to create worktree: boom")
		})
	})

	describe("deleteWorktree", () => {
		beforeEach(() => {
			mockedExec.mockReturnValue(ok(WORKTREE_LIST) as never)
		})

		it("removes the worktree and its branch", async () => {
			const result = await service.deleteWorktree("/repo", "/repo-feature/")

			expect(mockedExecFile).toHaveBeenNthCalledWith(1, "git", ["worktree", "remove", "/repo-feature/"], {
				cwd: "/repo",
			})
			expect(mockedExecFile).toHaveBeenNthCalledWith(2, "git", ["branch", "-d", "feature"], { cwd: "/repo" })
			expect(result).toEqual({ success: true, message: "Worktree removed from /repo-feature/" })
		})

		it("passes --force when requested", async () => {
			await service.deleteWorktree("/repo", "/repo-feature", true)

			expect(mockedExecFile).toHaveBeenNthCalledWith(
				1,
				"git",
				["worktree", "remove", "--force", "/repo-feature"],
				{ cwd: "/repo" },
			)
		})

		it("succeeds even when branch deletion fails", async () => {
			mockedExecFile.mockReturnValueOnce(ok() as never)
			mockedExecFile.mockReturnValueOnce(Promise.reject(new Error("not fully merged")) as never)

			await expect(service.deleteWorktree("/repo", "/repo-feature")).resolves.toMatchObject({ success: true })
		})

		it("skips branch deletion for unknown worktrees", async () => {
			await service.deleteWorktree("/repo", "/repo-other")

			expect(mockedExecFile).toHaveBeenCalledTimes(1)
		})

		it("reports failures", async () => {
			mockedExecFile.mockReturnValue(Promise.reject(new Error("worktree is dirty")) as never)

			await expect(service.deleteWorktree("/repo", "/repo-feature")).resolves.toEqual({
				success: false,
				message: "Failed to delete worktree: worktree is dirty",
			})
		})
	})

	describe("getAvailableBranches", () => {
		const mockBranchCommands = () => {
			mockedExec.mockImplementation(((command: string) => {
				if (command === "git worktree list --porcelain") {
					return ok(WORKTREE_LIST)
				}
				if (command.startsWith("git branch -r")) {
					return ok("origin/main\norigin/feature\norigin/other\norigin/HEAD -> origin/main\n")
				}
				if (command.startsWith("git branch")) {
					return ok("main\nfeature\nother\n")
				}
				return ok("main\n")
			}) as never)
		}

		it("excludes branches checked out in worktrees by default", async () => {
			mockBranchCommands()

			await expect(service.getAvailableBranches("/repo")).resolves.toEqual({
				localBranches: ["other"],
				remoteBranches: ["origin/other"],
				currentBranch: "main",
			})
		})

		it("includes worktree branches when requested", async () => {
			mockBranchCommands()

			await expect(service.getAvailableBranches("/repo", true)).resolves.toEqual({
				localBranches: ["main", "feature", "other"],
				remoteBranches: ["origin/main", "origin/feature", "origin/other"],
				currentBranch: "main",
			})
		})

		it("returns empty results on failure", async () => {
			mockedExec.mockImplementation(((command: string) =>
				command.startsWith("git branch") ? Promise.reject(new Error("fatal")) : ok()) as never)

			await expect(service.getAvailableBranches("/repo")).resolves.toEqual({
				localBranches: [],
				remoteBranches: [],
				currentBranch: "",
			})
		})
	})

	describe("checkoutBranch", () => {
		it("checks out the branch", async () => {
			await expect(service.checkoutBranch("/repo", "feature")).resolves.toEqual({
				success: true,
				message: "Checked out branch feature",
			})
			expect(mockedExecFile).toHaveBeenCalledWith("git", ["checkout", "feature"], { cwd: "/repo" })
		})

		it("reports failures", async () => {
			mockedExecFile.mockReturnValue(Promise.reject(new Error("local changes")) as never)

			await expect(service.checkoutBranch("/repo", "feature")).resolves.toEqual({
				success: false,
				message: "Failed to checkout branch: local changes",
			})
		})
	})

	it("exports a shared instance", () => {
		expect(worktreeService).toBeInstanceOf(WorktreeService)
	})
})
