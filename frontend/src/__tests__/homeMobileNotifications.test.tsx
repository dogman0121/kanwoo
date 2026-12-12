import "@testing-library/jest-dom"
import { render, screen } from "@testing-library/react"
import { configureStore } from "@reduxjs/toolkit"
import { Provider } from "react-redux"
import HomePageMobile from "@/features/home/pages/HomePageMobile"

jest.mock("@/components/SiteLogo", () => () => null)
jest.mock("@/app/(default-layout)/_layouts/Footer", () => () => null)
jest.mock("@/features/home/components/HomeBlock", () => () => null)
jest.mock("@/features/home/hooks/use-block-loader", () => ({
    __esModule: true,
    default: () => ({ loadBlock: jest.fn() }),
}))

function renderHome(profile: { unread_notifications_count: number } | null) {
    const store = configureStore({
        reducer: () => ({ auth: { authProfile: { profile: { profile } } } }),
    })
    return render(<Provider store={store}><HomePageMobile map={[]} /></Provider>)
}

test("mobile header links directly to notifications and shows the unread count", () => {
    renderHome({ unread_notifications_count: 3 })
    const link = screen.getByRole("link", { name: "Уведомления" })
    expect(link).toHaveAttribute("href", "/notifications")
    expect(link).toHaveTextContent("3")
    expect(link).not.toHaveAttribute("aria-haspopup")
})

test("mobile header hides notifications for anonymous visitors", () => {
    renderHome(null)
    expect(screen.queryByRole("link", { name: "Уведомления" })).not.toBeInTheDocument()
})
