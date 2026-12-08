import { act, cleanup, render } from "@testing-library/react"
import Advertisement from "@/features/reader/components/Advertisement"
import YandexAdvertisementBlock from "@/lib/yandex-ad/YandexAdvertisementBlock"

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

test("the reusable block accepts other IDs and cleans up before switching advertisements", () => {
    const manager = installSdk()
    window.yaContextCb = { push: callback => callback() }
    const first = { blockId: "R-A-123-1", renderTo: "sidebar-ad" }
    const second = { blockId: "R-A-123-2", renderTo: "footer-ad" }
    const { rerender } = render(
        <YandexAdvertisementBlock blockId={first.blockId} containerId={first.renderTo} />
    )

    expect(manager.render).toHaveBeenCalledWith(first)
    expect(document.getElementById(first.renderTo)).not.toBeNull()

    rerender(<YandexAdvertisementBlock blockId={second.blockId} containerId={second.renderTo} />)

    expect(manager.destroy).toHaveBeenCalledTimes(1)
    expect(manager.destroy).toHaveBeenCalledWith(first)
    expect(manager.render).toHaveBeenLastCalledWith(second)
    expect(document.getElementById(first.renderTo)).toBeNull()
    expect(document.getElementById(second.renderTo)).not.toBeNull()
})
