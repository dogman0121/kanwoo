import "@testing-library/jest-dom"
import { fireEvent, render, screen } from "@testing-library/react"
import NotificationsButton from "@/app/(default-layout)/_layouts/components/NotificationsButton"

test("without href it renders a button and passes the button event to its handler", () => {
    const onClick = jest.fn()
    render(<NotificationsButton count={3} size="small" color="inherit" onClick={event => {
        onClick(event.currentTarget.tagName)
    }} />)

    const button = screen.getByRole("button", { name: "Уведомления" })
    expect(button.tagName).toBe("BUTTON")
    expect(screen.getByText("3")).toBeInTheDocument()
    fireEvent.click(button)
    expect(onClick).toHaveBeenCalledWith("BUTTON")
})

test("with href it renders a Next.js link and passes the anchor event to its handler", () => {
    const onClick = jest.fn()
    render(<NotificationsButton href="/notifications" count={2} size="small" color="inherit" onClick={event => {
        event.preventDefault()
        onClick(event.currentTarget.href)
    }} />)

    const link = screen.getByRole("link", { name: "Уведомления" })
    expect(link).toHaveAttribute("href", "/notifications")
    expect(screen.queryByRole("button")).not.toBeInTheDocument()
    fireEvent.click(link)
    expect(onClick).toHaveBeenCalledWith("http://localhost/notifications")
})
