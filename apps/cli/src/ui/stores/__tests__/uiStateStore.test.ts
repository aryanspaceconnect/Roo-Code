import type { AutocompletePickerState } from "../../components/autocomplete/types.js"
import { useUIStateStore } from "../uiStateStore.js"

const defaultPickerState: AutocompletePickerState = {
	activeTrigger: null,
	results: [],
	selectedIndex: 0,
	isOpen: false,
	isLoading: false,
	triggerInfo: null,
}

describe("useUIStateStore", () => {
	beforeEach(() => {
		useUIStateStore.getState().resetUIState()
	})

	it("starts with UI state defaults", () => {
		expect(useUIStateStore.getState()).toMatchObject({
			showExitHint: false,
			pendingExit: false,
			countdownSeconds: null,
			showCustomInput: false,
			isTransitioningToCustomInput: false,
			manualFocus: null,
			showTodoViewer: false,
			pickerState: defaultPickerState,
		})
	})

	it("updates individual flags without touching the others", () => {
		const { setShowExitHint, setPendingExit, setShowTodoViewer } = useUIStateStore.getState()

		setShowExitHint(true)
		setPendingExit(true)
		setShowTodoViewer(true)

		expect(useUIStateStore.getState()).toMatchObject({
			showExitHint: true,
			pendingExit: true,
			showTodoViewer: true,
			countdownSeconds: null,
		})
	})

	it("stores the countdown and clears it with null", () => {
		useUIStateStore.getState().setCountdownSeconds(5)
		expect(useUIStateStore.getState().countdownSeconds).toBe(5)

		useUIStateStore.getState().setCountdownSeconds(null)
		expect(useUIStateStore.getState().countdownSeconds).toBeNull()
	})

	it("tracks custom input mode and its transition", () => {
		useUIStateStore.getState().setShowCustomInput(true)
		useUIStateStore.getState().setIsTransitioningToCustomInput(true)

		expect(useUIStateStore.getState()).toMatchObject({
			showCustomInput: true,
			isTransitioningToCustomInput: true,
		})
	})

	it("tracks manual focus targets", () => {
		useUIStateStore.getState().setManualFocus("scroll")
		expect(useUIStateStore.getState().manualFocus).toBe("scroll")

		useUIStateStore.getState().setManualFocus("input")
		expect(useUIStateStore.getState().manualFocus).toBe("input")

		useUIStateStore.getState().setManualFocus(null)
		expect(useUIStateStore.getState().manualFocus).toBeNull()
	})

	it("replaces the picker state wholesale", () => {
		const pickerState: AutocompletePickerState = {
			...defaultPickerState,
			isOpen: true,
			selectedIndex: 2,
			results: [{ key: "a" }, { key: "b" }],
		}

		useUIStateStore.getState().setPickerState(pickerState)

		expect(useUIStateStore.getState().pickerState).toEqual(pickerState)
	})

	it("resets every field back to the defaults", () => {
		const { setShowExitHint, setCountdownSeconds, setManualFocus, setPickerState, resetUIState } =
			useUIStateStore.getState()

		setShowExitHint(true)
		setCountdownSeconds(3)
		setManualFocus("input")
		setPickerState({ ...defaultPickerState, isOpen: true })

		resetUIState()

		expect(useUIStateStore.getState()).toMatchObject({
			showExitHint: false,
			countdownSeconds: null,
			manualFocus: null,
			pickerState: defaultPickerState,
		})
	})
})
