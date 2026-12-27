import React from "react"
import "@testing-library/jest-dom"
import { fireEvent, render, screen } from "@testing-library/react"
import LinkImage from "@/features/profile/components/LinkImage"
import ProfileLink from "@/features/profile/components/ProfileLink"

test("requests a 64-pixel favicon from Icon Horse with error fallback while displaying it at 20 pixels", () => {
    render(<LinkImage link="https://example.com/page" alt="Website icon" />)
    const image = screen.getByRole("img", { name: "Website icon" })
    expect(image).toHaveAttribute("src", "https://icon.horse/icon/example.com/64?fallback=404")
    expect(image).toHaveAttribute("width", "20")
    expect(image).toHaveAttribute("height", "20")
    expect(image).toHaveStyle({ objectFit: "contain" })
})

test("falls back to the MUI link icon after an error and retries when the domain changes", () => {
    const onError = jest.fn()
    const { rerender } = render(<LinkImage link="https://example.com" alt="Website icon" width={25} height={25} style={{ flexShrink: 0 }} onError={onError} />)
    const image = screen.getByRole("img", { name: "Website icon" })
    fireEvent.error(image)
    const fallback = screen.getByRole("img", { name: "Website icon" })
    expect(fallback.tagName.toLowerCase()).toBe("svg")
    expect(fallback).toHaveStyle({ width: "25px", height: "25px", flexShrink: 0 })
    expect(onError).toHaveBeenCalledTimes(1)
    rerender(<LinkImage link="https://other.example.com" alt="Website icon" />)
    expect(screen.getByRole("img", { name: "Website icon" })).toHaveAttribute("src", "https://icon.horse/icon/other.example.com/64?fallback=404")
})

test("keeps icon styling and link behavior inside the profile chip after an error", () => {
    render(<ProfileLink link={{ name: "Сайт", link: "https://example.com" }} />)
    const link = screen.getByRole("link", { name: "Сайт" })
    const image = link.querySelector("img")!
    expect(image).toHaveClass("MuiChip-icon")
    fireEvent.error(image)
    const fallback = link.querySelector("svg")!
    expect(fallback).toHaveClass("MuiChip-icon")
    expect(fallback).toHaveAttribute("aria-hidden", "true")
    expect(fallback).toHaveStyle({ width: "20px", height: "20px" })
    expect(link.querySelector("img")).not.toBeInTheDocument()
    expect(link).toHaveAttribute("href", "https://example.com")
})
