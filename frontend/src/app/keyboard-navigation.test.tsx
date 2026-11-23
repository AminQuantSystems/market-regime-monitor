import { fireEvent, render, screen, within } from "@testing-library/react"
import { describe, expect, it, vi } from "vitest"
import { App } from "./App"
import { boardFixture } from "../test/board-fixture"

async function renderBoard() {
  const fetchMock = vi.fn(() => Promise.resolve({
    ok: true,
    json: () => Promise.resolve(boardFixture),
  } as Response))
  vi.stubGlobal("fetch", fetchMock)
  render(<App />)
  await screen.findByRole("heading", { name: "S&P 500" })
  return fetchMock
}

describe("market keyboard navigation", () => {
  it("moves focus, selection and detail together without requesting another analysis", async () => {
    const fetchMock = await renderBoard()
    const first = screen.getByRole("button", { name: "S&P 500 SPY" })
    const second = screen.getByRole("button", { name: "Nasdaq 100 QQQ" })
    const rowsBefore = screen.getAllByRole("rowheader").map((row) => row.textContent)
    first.focus()

    expect(fireEvent.keyDown(first, { key: "ArrowDown" })).toBe(false)
    expect(second).toHaveFocus()
    expect(second).toHaveAttribute("aria-pressed", "true")
    expect(first.closest("tr")).toHaveAttribute("aria-selected", "false")
    expect(second.closest("tr")).toHaveAttribute("aria-selected", "true")
    const detail = screen.getByRole("complementary", { name: "Nasdaq 100" })
    expect(detail.id).toBe(second.getAttribute("aria-controls"))
    expect(within(detail).getByRole("heading", { level: 2 })).toHaveTextContent("Nasdaq 100")
    expect(within(detail).getByText("QQQ")).toBeInTheDocument()

    fireEvent.keyDown(second, { key: "ArrowUp" })
    expect(first).toHaveFocus()
    expect(first.closest("tr")).toHaveAttribute("aria-selected", "true")
    expect(screen.getAllByRole("rowheader").map((row) => row.textContent)).toEqual(rowsBefore)
    expect(fetchMock).toHaveBeenCalledTimes(1)
  })

  it("stops at both ends and keeps every market in the normal Tab order", async () => {
    await renderBoard()
    const buttons = screen.getAllByRole("rowheader").map((row) => within(row).getByRole("button"))
    buttons[0].focus()
    fireEvent.keyDown(buttons[0], { key: "ArrowUp" })
    expect(buttons[0]).toHaveFocus()
    for (let index = 1; index < buttons.length; index += 1) {
      fireEvent.keyDown(buttons[index - 1], { key: "ArrowDown" })
      expect(buttons[index]).toHaveFocus()
    }
    fireEvent.keyDown(buttons[buttons.length - 1], { key: "ArrowDown" })
    expect(buttons[buttons.length - 1]).toHaveFocus()
    expect(screen.getAllByRole("row").filter((row) => row.getAttribute("aria-selected") === "true")).toHaveLength(1)
    for (const button of buttons) {
      expect(button.tabIndex).toBe(0)
    }
    expect(fireEvent.keyDown(buttons[buttons.length - 1], { key: "Tab" })).toBe(true)
  })

  it("preserves modified arrows and other keys without changing selection", async () => {
    await renderBoard()
    const first = screen.getByRole("button", { name: "S&P 500 SPY" })
    first.focus()
    for (const modifiers of [{ ctrlKey: true }, { altKey: true }, { metaKey: true }, { shiftKey: true }]) {
      expect(fireEvent.keyDown(first, { key: "ArrowDown", ...modifiers })).toBe(true)
    }
    expect(fireEvent.keyDown(first, { key: "ArrowRight" })).toBe(true)
    expect(first).toHaveFocus()
    expect(first).toHaveAttribute("aria-pressed", "true")
    expect(screen.getByRole("complementary", { name: "S&P 500" })).toBeInTheDocument()
  })

  it("keeps mouse selection and the detail panel's accessible name in sync", async () => {
    await renderBoard()
    const button = screen.getByRole("button", { name: "Japan Equities EWJ" })
    fireEvent.click(button)
    expect(button.closest("tr")).toHaveAttribute("aria-selected", "true")
    const panel = screen.getByRole("complementary", { name: "Japan Equities" })
    const labelId = panel.getAttribute("aria-labelledby")
    expect(labelId).toBeTruthy()
    expect(document.getElementById(labelId!)).toHaveTextContent("Japan Equities")
  })
})
