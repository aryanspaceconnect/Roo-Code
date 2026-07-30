import {
	extractToolData,
	formatToolAskMessage,
	formatToolOutput,
	parseMarkdownChecklist,
	parseTodosFromToolInfo,
} from "../tools.js"

describe("extractToolData", () => {
	it("defaults the tool name when it is missing", () => {
		expect(extractToolData({})).toEqual({
			tool: "unknown",
			path: undefined,
			isOutsideWorkspace: undefined,
			isProtected: undefined,
			content: undefined,
			reason: undefined,
		})
	})

	it("copies common fields", () => {
		expect(
			extractToolData({
				tool: "readFile",
				path: "src/index.ts",
				isOutsideWorkspace: true,
				isProtected: false,
				content: "hello",
				reason: "because",
			}),
		).toEqual({
			tool: "readFile",
			path: "src/index.ts",
			isOutsideWorkspace: true,
			isProtected: false,
			content: "hello",
			reason: "because",
		})
	})

	it("copies diff fields and validates diff stats", () => {
		const withStats = extractToolData({ diff: "@@", diffStats: { added: 2, removed: 1 } })
		expect(withStats.diff).toBe("@@")
		expect(withStats.diffStats).toEqual({ added: 2, removed: 1 })

		expect(extractToolData({ diffStats: { added: 2 } }).diffStats).toBeUndefined()
		expect(extractToolData({ diffStats: { added: "2", removed: "1" } }).diffStats).toBeUndefined()
	})

	it("copies search fields", () => {
		expect(extractToolData({ regex: "foo", filePattern: "*.ts", query: "bar" })).toMatchObject({
			regex: "foo",
			filePattern: "*.ts",
			query: "bar",
		})
	})

	it("prefers mode_slug over mode", () => {
		expect(extractToolData({ mode: "code" }).mode).toBe("code")
		expect(extractToolData({ mode: "code", mode_slug: "architect" }).mode).toBe("architect")
	})

	it("copies command fields", () => {
		expect(extractToolData({ command: "ls", output: "file.ts" })).toMatchObject({
			command: "ls",
			output: "file.ts",
		})
	})

	it("maps batch file reads and defaults missing paths", () => {
		expect(
			extractToolData({
				files: [{ path: "a.ts", lineSnippet: "1-2", isOutsideWorkspace: false, key: "k", content: "c" }, {}],
			}).batchFiles,
		).toEqual([
			{ path: "a.ts", lineSnippet: "1-2", isOutsideWorkspace: false, key: "k", content: "c" },
			{ path: "", lineSnippet: undefined, isOutsideWorkspace: undefined, key: undefined, content: undefined },
		])
	})

	it("maps batch diffs", () => {
		expect(
			extractToolData({
				batchDiffs: [
					{
						path: "a.ts",
						changeCount: 3,
						key: "k",
						content: "c",
						diffStats: { added: 1, removed: 0 },
						diffs: [{ content: "x", startLine: 4 }],
					},
					{},
				],
			}).batchDiffs,
		).toEqual([
			{
				path: "a.ts",
				changeCount: 3,
				key: "k",
				content: "c",
				diffStats: { added: 1, removed: 0 },
				diffs: [{ content: "x", startLine: 4 }],
			},
			{
				path: "",
				changeCount: undefined,
				key: undefined,
				content: undefined,
				diffStats: undefined,
				diffs: undefined,
			},
		])
	})

	it("ignores batch fields that are not arrays", () => {
		const toolData = extractToolData({ files: "a.ts", batchDiffs: {} })
		expect(toolData.batchFiles).toBeUndefined()
		expect(toolData.batchDiffs).toBeUndefined()
	})

	it("copies question, result and display hints", () => {
		expect(extractToolData({ question: "q", result: "r", lineNumber: 12, additionalFileCount: 3 })).toMatchObject({
			question: "q",
			result: "r",
			lineNumber: 12,
			additionalFileCount: 3,
		})
	})
})

describe("formatToolOutput", () => {
	it("formats mode switches with and without a reason", () => {
		expect(formatToolOutput({ tool: "switchMode", mode: "code", reason: "refactor" })).toBe(
			"→ code mode\n  refactor",
		)
		expect(formatToolOutput({ tool: "switchMode" })).toBe("→ unknown mode")
		expect(formatToolOutput({ tool: "switch_mode", mode_slug: "architect" })).toBe("→ architect mode")
		expect(formatToolOutput({ tool: "switch_mode", mode: "ask" })).toBe("→ ask mode")
		expect(formatToolOutput({ tool: "switch_mode" })).toBe("→ unknown mode")
	})

	it("formats commands", () => {
		expect(formatToolOutput({ tool: "execute_command", command: "pnpm test" })).toBe("$ pnpm test")
		expect(formatToolOutput({ tool: "execute_command" })).toBe("$ (no command)")
	})

	it("formats file reads for single and batch files", () => {
		expect(formatToolOutput({ tool: "read_file", path: "a.ts" })).toBe("📄 a.ts")
		expect(formatToolOutput({ tool: "read_file" })).toBe("📄 (no path)")
		expect(formatToolOutput({ tool: "read_file", files: [{ path: "a.ts" }, { path: "b.ts" }] })).toBe(
			"📄 a.ts\n📄 b.ts",
		)
		expect(formatToolOutput({ tool: "read_file", path: "a.ts", files: [] })).toBe("📄 a.ts")
	})

	it("formats writes and diffs", () => {
		expect(formatToolOutput({ tool: "write_to_file", path: "a.ts" })).toBe("📝 a.ts")
		expect(formatToolOutput({ tool: "write_to_file" })).toBe("📝 (no path)")
		expect(formatToolOutput({ tool: "apply_diff", path: "a.ts" })).toBe("✏️ a.ts")
		expect(formatToolOutput({ tool: "apply_diff" })).toBe("✏️ (no path)")
	})

	it("formats searches and listings", () => {
		expect(formatToolOutput({ tool: "search_files", regex: "foo", path: "src" })).toBe('🔍 "foo" in src')
		expect(formatToolOutput({ tool: "search_files", regex: "foo" })).toBe('🔍 "foo" in .')
		expect(formatToolOutput({ tool: "list_files", path: "src", recursive: true })).toBe("📁 src (recursive)")
		expect(formatToolOutput({ tool: "list_files" })).toBe("📁 .")
	})

	it("truncates long completion results", () => {
		expect(formatToolOutput({ tool: "attempt_completion", result: "done" })).toBe("✅ done")
		expect(formatToolOutput({ tool: "attempt_completion" })).toBe("✅ Task completed")
		expect(formatToolOutput({ tool: "attempt_completion", result: "x".repeat(150) })).toBe(
			`✅ ${"x".repeat(100)}...`,
		)
	})

	it("formats followup questions and subtasks", () => {
		expect(formatToolOutput({ tool: "ask_followup_question", question: "why?" })).toBe("❓ why?")
		expect(formatToolOutput({ tool: "ask_followup_question" })).toBe("❓ (no question)")
		expect(formatToolOutput({ tool: "new_task", mode: "code" })).toBe("📋 Creating subtask in code mode")
		expect(formatToolOutput({ tool: "new_task" })).toBe("📋 Creating subtask")
	})

	it("returns a marker for todo list updates", () => {
		expect(formatToolOutput({ tool: "update_todo_list", todos: [] })).toBe("☑ TODO list updated")
		expect(formatToolOutput({ tool: "updateTodoList", todos: [] })).toBe("☑ TODO list updated")
	})

	it("formats unknown tools by listing their parameters", () => {
		expect(formatToolOutput({ tool: "mystery", foo: "bar", count: 2 })).toBe("foo: bar\ncount: 2")
		expect(formatToolOutput({ tool: "mystery" })).toBe("(no parameters)")
		expect(formatToolOutput({})).toBe("(no parameters)")
		expect(formatToolOutput({ tool: "mystery", foo: "y".repeat(150) })).toBe(`foo: ${"y".repeat(100)}...`)
	})
})

describe("formatToolAskMessage", () => {
	it("formats mode switch approvals", () => {
		expect(formatToolAskMessage({ tool: "switchMode", mode: "code", reason: "refactor" })).toBe(
			"Switch to code mode?\nReason: refactor",
		)
		expect(formatToolAskMessage({ tool: "switch_mode", mode_slug: "architect" })).toBe("Switch to architect mode?")
		expect(formatToolAskMessage({ tool: "switch_mode" })).toBe("Switch to unknown mode?")
	})

	it("formats command approvals", () => {
		expect(formatToolAskMessage({ tool: "execute_command", command: "ls" })).toBe("Run command?\n$ ls")
		expect(formatToolAskMessage({ tool: "execute_command" })).toBe("Run command?\n$ (no command)")
	})

	it("formats file read approvals", () => {
		expect(formatToolAskMessage({ tool: "read_file", files: [{ path: "a.ts" }, { path: "b.ts" }] })).toBe(
			"Read 2 file(s)?\n  a.ts\n  b.ts",
		)
		expect(formatToolAskMessage({ tool: "read_file", path: "a.ts" })).toBe("Read file: a.ts")
		expect(formatToolAskMessage({ tool: "read_file" })).toBe("Read file: (no path)")
	})

	it("formats write and diff approvals", () => {
		expect(formatToolAskMessage({ tool: "write_to_file", path: "a.ts" })).toBe("Write to file: a.ts")
		expect(formatToolAskMessage({ tool: "write_to_file" })).toBe("Write to file: (no path)")
		expect(formatToolAskMessage({ tool: "apply_diff", path: "a.ts" })).toBe("Apply changes to: a.ts")
		expect(formatToolAskMessage({ tool: "apply_diff" })).toBe("Apply changes to: (no path)")
	})

	it("formats unknown tool approvals with indented parameters", () => {
		expect(formatToolAskMessage({ tool: "mystery", foo: "bar", nested: { a: 1 } })).toBe(
			'mystery\n  foo: bar\n  nested: {"a":1}',
		)
		expect(formatToolAskMessage({ tool: "mystery" })).toBe("mystery")
		expect(formatToolAskMessage({})).toBe("unknown")
		expect(formatToolAskMessage({ tool: "mystery", foo: "y".repeat(100) })).toBe(
			`mystery\n  foo: ${"y".repeat(80)}...`,
		)
	})
})

describe("parseTodosFromToolInfo", () => {
	it("returns null when no todos are present", () => {
		expect(parseTodosFromToolInfo({})).toBeNull()
		expect(parseTodosFromToolInfo({ todos: 42 })).toBeNull()
	})

	it("normalizes todo arrays and drops non-object entries", () => {
		expect(
			parseTodosFromToolInfo({
				todos: [{ id: "a", content: "first", status: "completed" }, {}, "nope", null],
			}),
		).toEqual([
			{ id: "a", content: "first", status: "completed" },
			{ id: "todo-1", content: "", status: "pending" },
		])
	})

	it("parses markdown checklist strings", () => {
		expect(parseTodosFromToolInfo({ todos: "[x] done\n[ ] next" })).toEqual([
			{ id: "todo-0", content: "done", status: "completed" },
			{ id: "todo-1", content: "next", status: "pending" },
		])
	})
})

describe("parseMarkdownChecklist", () => {
	it("maps checkbox characters to statuses", () => {
		expect(parseMarkdownChecklist("[ ] pending\n[-] doing\n[x] done\n[X] also done")).toEqual([
			{ id: "todo-0", content: "pending", status: "pending" },
			{ id: "todo-1", content: "doing", status: "in_progress" },
			{ id: "todo-2", content: "done", status: "completed" },
			{ id: "todo-3", content: "also done", status: "completed" },
		])
	})

	it("skips blank lines and non-checklist lines while keeping line-based ids", () => {
		expect(parseMarkdownChecklist("# Plan\n\n   \n  [x] indented  \nnot a todo")).toEqual([
			{ id: "todo-3", content: "indented", status: "completed" },
		])
	})

	it("returns an empty array when nothing matches", () => {
		expect(parseMarkdownChecklist("")).toEqual([])
		expect(parseMarkdownChecklist("just text")).toEqual([])
	})
})
