// Образец теста компонента. Общие правила: docs/testing.md в корне репозитория.
import { fireEvent, render, screen } from "@testing-library/react"
import { Provider } from "react-redux"
import AppButton from "@/components/app/AppButton"
import { selectAuthSnackbarOpen } from "@/features/global/states/app/slice"
import { makeStore } from "@/lib/state/store"

describe("AppButton", () => {
    test("выполняет общедоступное действие после нажатия", () => {
        // Подготовка: отдельное хранилище и обработчик для этого сценария.
        const store = makeStore()
        const onSave = jest.fn()
        render(
            <Provider store={store}>
                <AppButton onClick={onSave}>Сохранить</AppButton>
            </Provider>
        )

        // Действие: пользователь находит кнопку по её роли и названию.
        fireEvent.click(screen.getByRole("button", { name: "Сохранить" }))

        // Проверка: действие выполнено без запроса авторизации.
        expect(onSave).toHaveBeenCalledTimes(1)
        expect(selectAuthSnackbarOpen(store.getState())).toBe(false)
    })

    test("запрашивает авторизацию и не выполняет защищённое действие гостя", () => {
        // Подготовка: в новом хранилище нет активного профиля.
        const store = makeStore()
        const onSave = jest.fn()
        render(
            <Provider store={store}>
                <AppButton authRequired onClick={onSave}>Сохранить</AppButton>
            </Provider>
        )

        // Действие: гость нажимает кнопку защищённого действия.
        fireEvent.click(screen.getByRole("button", { name: "Сохранить" }))

        // Проверка: вместо выполнения действия появляется запрос авторизации.
        expect(onSave).not.toHaveBeenCalled()
        expect(selectAuthSnackbarOpen(store.getState())).toBe(true)
    })
})
