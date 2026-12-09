import { act, cleanup, render } from "@testing-library/react"
import { hydrateRoot } from "react-dom/client"
import { renderToString } from "react-dom/server"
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

test("renders the configured block into its own container", () => {
    const { container } = render(<Advertisement />)
    const containerId = container.querySelector("[id]")!.id
    const callbacks = window.yaContextCb as Array<() => void>
    const manager = installSdk()
    expect(manager.render).not.toHaveBeenCalled()
    act(() => callbacks.forEach(callback => callback()))
    expect(manager.render).toHaveBeenCalledTimes(1)
    expect(manager.render).toHaveBeenCalledWith({
        blockId: "R-A-20604688-1",
        renderTo: containerId,
    })
    expect(containerId).toMatch(/^yandex_rtb_R-A-20604688-1-.+/)
    expect(document.getElementById(containerId)).not.toBeNull()
})

test("keeps independent containers stable and cleans up only the removed advertisement", () => {
    const manager = installSdk()
    window.yaContextCb = { push: callback => callback() }
    const { container, rerender } = render(<>
        <Advertisement key="first" />
        <Advertisement key="second" />
    </>)
    const ids = Array.from(container.querySelectorAll("[id]"), element => element.id)
    expect(new Set(ids).size).toBe(2)
    expect(manager.render.mock.calls.map(([target]) => target.renderTo)).toEqual(ids)

    rerender(<>
        <Advertisement key="first" />
        <Advertisement key="second" />
    </>)
    expect(Array.from(container.querySelectorAll("[id]"), element => element.id)).toEqual(ids)
    expect(manager.render).toHaveBeenCalledTimes(2)
    expect(manager.destroy).not.toHaveBeenCalled()

    rerender(<><Advertisement key="second" /></>)
    expect(container.querySelector("[id]")!.id).toBe(ids[1])
    expect(manager.destroy).toHaveBeenCalledTimes(1)
    expect(manager.destroy).toHaveBeenCalledWith({
        blockId: "R-A-20604688-1",
        renderTo: ids[0],
    })
})

test("preserves server container IDs during hydration", async () => {
    const advertisements = <><Advertisement /><Advertisement /></>
    const container = document.createElement("div")
    container.innerHTML = renderToString(advertisements)
    document.body.appendChild(container)
    const ids = Array.from(container.querySelectorAll("[id]"), element => element.id)
    const errors = jest.spyOn(console, "error").mockImplementation(() => {})
    const onRecoverableError = jest.fn()
    const manager = installSdk()
    window.yaContextCb = { push: callback => callback() }
    let root: ReturnType<typeof hydrateRoot> | undefined

    try {
        await act(async () => {
            root = hydrateRoot(container, advertisements, { onRecoverableError })
        })
        expect(new Set(ids).size).toBe(2)
        expect(Array.from(container.querySelectorAll("[id]"), element => element.id)).toEqual(ids)
        expect(manager.render.mock.calls.map(([target]) => target.renderTo)).toEqual(ids)
        expect(onRecoverableError).not.toHaveBeenCalled()
        expect(errors).not.toHaveBeenCalled()
    } finally {
        await act(async () => root?.unmount())
        container.remove()
        errors.mockRestore()
    }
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
