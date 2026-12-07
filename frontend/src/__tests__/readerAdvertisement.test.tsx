import { act, cleanup, render } from "@testing-library/react"
import Advertisement from "@/features/reader/components/Advertisement"

afterEach(() => {
    cleanup()
    delete window.yaContextCb
    delete window.Ya
})

function installSdk() {
    const manager = { render: jest.fn(), destroy: jest.fn() }
    window.Ya = { Context: { AdvManager: manager } }
    return manager
}

test("uses the block and container IDs from the Yandex snippet", () => {
    render(<Advertisement />)
    const callbacks = window.yaContextCb as Array<() => void>
    const manager = installSdk()
    expect(manager.render).not.toHaveBeenCalled()
    act(() => callbacks.forEach(callback => callback()))
    expect(manager.render).toHaveBeenCalledTimes(1)
    expect(manager.render).toHaveBeenCalledWith({
        blockId: "R-A-20604688-1",
        renderTo: "yandex_rtb_R-A-20604688-1",
    })
    expect(document.getElementById("yandex_rtb_R-A-20604688-1")).not.toBeNull()
})

test("does not render after the component is removed", () => {
    const { unmount } = render(<Advertisement />)
    const callbacks = window.yaContextCb as Array<() => void>
    unmount()
    const manager = installSdk()
    act(() => callbacks.forEach(callback => callback()))
    expect(manager.render).not.toHaveBeenCalled()
})

test("renders with a loaded SDK and cleans up its own block", () => {
    const manager = installSdk()
    window.yaContextCb = { push: callback => callback() }
    const { unmount } = render(<Advertisement />)
    expect(manager.render).toHaveBeenCalledTimes(1)
    unmount()
    expect(manager.destroy).toHaveBeenCalledWith(manager.render.mock.calls[0][0])
})
