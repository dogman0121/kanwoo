import "@testing-library/jest-dom"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import DateListGroup from "@/components/date-list/DateListGroup"
import { formatDate } from "@/components/date-list/format-date"

const date = "2026-12-01"

test("date groups allow hiding by default", async () => {
    render(<DateListGroup date={date}><a href="/entry">Запись</a></DateListGroup>)
    const heading = screen.getByRole("button", { name: formatDate(date) })
    expect(heading).toHaveAttribute("aria-expanded", "true")
    fireEvent.click(heading)
    expect(heading).toHaveAttribute("aria-expanded", "false")
    await waitFor(() => expect(screen.queryByRole("link")).toBeNull())
    fireEvent.click(heading)
    expect(await screen.findByRole("link")).toBeVisible()
})

test("allowHide=false keeps content visible with a static heading", () => {
    render(<DateListGroup date={date} allowHide={false}><a href="/entry">Запись</a></DateListGroup>)
    expect(screen.queryByRole("button")).toBeNull()
    expect(screen.queryByTestId("ExpandMoreRoundedIcon")).toBeNull()
    const heading = screen.getByRole("heading", { level: 2, name: formatDate(date) })
    fireEvent.click(heading)
    expect(screen.getByRole("region", { name: formatDate(date) })).toBeVisible()
    expect(screen.getByRole("link")).toBeVisible()
})
