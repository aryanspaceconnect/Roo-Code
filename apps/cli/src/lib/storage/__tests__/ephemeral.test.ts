import fs from "fs"
import os from "os"
import path from "path"

import { createEphemeralStorageDir } from "../ephemeral.js"

describe("createEphemeralStorageDir", () => {
	const created: string[] = []

	afterEach(async () => {
		await Promise.all(created.splice(0).map((dir) => fs.promises.rm(dir, { recursive: true, force: true })))
	})

	it("creates a unique directory under the system temp dir", async () => {
		const first = await createEphemeralStorageDir()
		const second = await createEphemeralStorageDir()
		created.push(first, second)

		expect(first).not.toBe(second)

		for (const dir of [first, second]) {
			expect(path.dirname(dir)).toBe(os.tmpdir())
			expect(path.basename(dir)).toMatch(/^roo-cli-\d+-[a-z0-9]+$/)
			expect((await fs.promises.stat(dir)).isDirectory()).toBe(true)
		}
	})
})
