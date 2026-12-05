import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import AvatarCircleInput from "@/features/profile/components/AvatarCircleInput"

const cropped = new File(["cropped"], "avatar.png", { type: "image/png" })
jest.mock("@/components/AvatarCropper", () => ({ open, onCrop }: { open: boolean; onCrop: (file: File) => void }) =>
    open ? <button onClick={() => onCrop(cropped)}>Обрезать</button> : null,
)

const createURL = jest.fn(() => "blob:avatar")
const revokeURL = jest.fn()
beforeEach(() => {
    Object.defineProperty(URL, "createObjectURL", { configurable: true, value: createURL })
    Object.defineProperty(URL, "revokeObjectURL", { configurable: true, value: revokeURL })
    jest.clearAllMocks()
})

test("previews an existing URL, a replacement file, and a cleared value", () => {
    const onChange = jest.fn()
    const { container, rerender } = render(<AvatarCircleInput value="/existing.png" onChange={onChange} />)
    expect(container.querySelector("img")?.getAttribute("src")).toBe("/existing.png")
    expect(createURL).not.toHaveBeenCalled()
    rerender(<AvatarCircleInput value={cropped} onChange={onChange} />)
    expect(container.querySelector("img")?.getAttribute("src")).toBe("blob:avatar")
    rerender(<AvatarCircleInput value={null} onChange={onChange} />)
    expect(container.querySelector("img")).toBeNull()
    expect(revokeURL).toHaveBeenCalledWith("blob:avatar")
    expect(onChange).not.toHaveBeenCalled()
})

test("passes the cropped image to the form", async () => {
    const onChange = jest.fn()
    const { container } = render(<AvatarCircleInput value={null} onChange={onChange} />)
    fireEvent.change(container.querySelector('input[type="file"]')!, { target: { files: [cropped] } })
    fireEvent.click(await screen.findByRole("button", { name: "Обрезать" }))
    await waitFor(() => expect(onChange).toHaveBeenCalledWith(cropped))
})
