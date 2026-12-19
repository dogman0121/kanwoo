import { fireEvent, render, screen } from "@testing-library/react"
import { combineReducers, configureStore } from "@reduxjs/toolkit"
import { Provider } from "react-redux"
import AppSnackbar from "@/components/app/AppSnackbar"
import appReducer, { init } from "@/features/global/states/app/slice"

test.each(["mobile", "desktop"] as const)("uses the %s transition selected by Redux", deviceType => {
    const store = configureStore({ reducer: { global: combineReducers({ app: appReducer }) } })
    store.dispatch(init({ deviceType }))
    const onClose = jest.fn()
    render(
        <Provider store={store}>
            <AppSnackbar open message="Сохранено" variant="success" onClose={onClose} />
        </Provider>,
    )

    const paper = screen.getByText("Сохранено").closest<HTMLElement>(".MuiPaper-root")
    expect(paper?.style.transition).toContain("transform")
    expect(paper?.style.transition.includes("opacity")).toBe(deviceType === "desktop")
    fireEvent.keyDown(document, { key: "Escape" })
    expect(onClose).toHaveBeenCalledTimes(1)
})
