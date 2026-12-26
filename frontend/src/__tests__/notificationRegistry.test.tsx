import "@testing-library/jest-dom"
import { fireEvent, render, screen } from "@testing-library/react"
import NotificationItem from "@/features/notifications/components/NotificationItem"
import NotificationMenuItem from "@/features/notifications/components/NotificationMenuItem"
import { defineNotification } from "@/features/notifications/notification-registry"
import type Notification from "@/features/notifications/types/notification.type"
import { NotificationType } from "@/features/notifications/types/notification.type"

const subscribed: Notification<NotificationType.ProfileSubscribed> = {
    id: 1,
    type_id: NotificationType.ProfileSubscribed,
    detail: { subscriber: { id: 8, slug: "reader", name: "Читатель", avatar: "https://cdn.test/avatar.png" } },
    created_at: "2026-12-26T12:00:00+00:00",
    read_at: null,
}
const replied: Notification<NotificationType.CommentReplied> = {
    ...subscribed,
    id: 2,
    type_id: NotificationType.CommentReplied,
    detail: { reply: { id: 4, text: "Спасибо за перевод!", creator_id: 8 } },
}

test("menu keeps the avatar size beside a long notification and wraps its text", () => {
    const subscriber = { ...subscribed.detail.subscriber!, name: "ОченьДлинноеИмяПодписчика".repeat(10) }
    render(<NotificationMenuItem notification={{ ...subscribed, detail: { subscriber } }} />)

    const link = screen.getByRole("link")
    const avatar = screen.getByRole("img", { name: subscriber.name })
    expect(link).toContainElement(avatar)
    expect(avatar.closest(".MuiListItemAvatar-root")).toHaveStyle({ flexShrink: "0" })
    expect(avatar.closest(".MuiAvatar-root")).toHaveStyle({ width: "40px", height: "40px" })
    expect(screen.getByText(`${subscriber.name} подписался на ваш профиль.`)).toHaveStyle({ overflowWrap: "anywhere" })
    expect(link.querySelector('a, button, [role="button"]')).toBeNull()
})

test("subscription shows the API profile, avatar, link and unread indicator", () => {
    render(<NotificationItem notification={subscribed} />)

    expect(screen.getByText("Читатель подписался на ваш профиль.")).toBeInTheDocument()
    expect(screen.getByRole("img", { name: "Читатель" })).toHaveAttribute("src", "https://cdn.test/avatar.png")
    expect(screen.getByRole("link")).toHaveAttribute("href", "/profiles/reader?")
    expect(screen.getByLabelText("Не прочитано")).toBeInTheDocument()
})

test("missing subscriber and avatar have usable fallbacks", () => {
    const { rerender } = render(<NotificationItem notification={{ ...subscribed, detail: { subscriber: null } }} />)
    expect(screen.getByText("Профиль подписчика удалён.")).toBeInTheDocument()
    expect(screen.queryByRole("link")).not.toBeInTheDocument()
    expect(screen.getByTestId("PersonRoundedIcon")).toBeInTheDocument()

    rerender(<NotificationItem notification={{
        ...subscribed,
        detail: { subscriber: { ...subscribed.detail.subscriber!, avatar: null } },
    }} />)
    expect(screen.getByText("Читатель подписался на ваш профиль.")).toBeInTheDocument()
    expect(screen.getByRole("link")).toHaveAttribute("href", "/profiles/reader?")
    expect(screen.getByTestId("PersonRoundedIcon")).toBeInTheDocument()
})

test("reply shows the API text and supports a deleted reply and read state", () => {
    const { rerender } = render(<NotificationItem notification={replied} />)
    expect(screen.getByText("Спасибо за перевод!")).toBeInTheDocument()
    expect(screen.getByText("Ответ на комментарий")).toBeInTheDocument()

    rerender(<NotificationItem notification={{ ...replied, detail: { reply: null }, read_at: replied.created_at }} />)
    expect(screen.getByText("Ответ удалён.")).toBeInTheDocument()
    expect(screen.queryByLabelText("Не прочитано")).not.toBeInTheDocument()
    expect(screen.queryByRole("link")).not.toBeInTheDocument()
})

test("reply text is rendered as text and unknown events retain a generic card", () => {
    const text = '<img src=x onerror="alert(1)">'
    const { rerender, container } = render(<NotificationItem notification={{
        ...replied, detail: { reply: { ...replied.detail.reply!, text } },
    }} />)
    expect(screen.getByText(text)).toBeInTheDocument()
    expect(container.querySelector("img")).toBeNull()

    rerender(<NotificationItem notification={{ ...replied, type_id: 100, detail: { message: "Новое событие" } }} />)
    expect(screen.getByText("Новое уведомление")).toBeInTheDocument()
    expect(screen.getByText("Новое событие")).toBeInTheDocument()
    expect(screen.getByTestId("NotificationsRoundedIcon")).toBeInTheDocument()
})

test("selection remains outside the subscriber link", () => {
    const onChange = jest.fn()
    render(<NotificationItem notification={subscribed} endAdornment={
        <input type="checkbox" aria-label="Выбрать уведомление" onChange={onChange} />
    } />)
    const checkbox = screen.getByRole("checkbox")
    expect(checkbox.closest("a")).toBeNull()
    fireEvent.click(checkbox)
    expect(onChange).toHaveBeenCalledTimes(1)
})

test("an event definition can supply custom content without changing the card", () => {
    const renderReply = defineNotification(NotificationType.CommentReplied, {
        title: "Ответ",
        content: ({ reply }) => <strong>{reply?.text}</strong>,
    })
    const presentation = renderReply(replied)
    render(<>{presentation.content}</>)
    expect(screen.getByText("Спасибо за перевод!").tagName).toBe("STRONG")
    expect(presentation.title).toBe("Ответ")
})
