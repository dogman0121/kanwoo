export function formatDate(dateString: string, now = new Date()) {
    const date = new Date(`${dateString}T00:00:00`)
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
    const yesterday = new Date(today)
    yesterday.setDate(yesterday.getDate() - 1)
    const prefix = date.getTime() === today.getTime() ? "Сегодня, " :
        date.getTime() === yesterday.getTime() ? "Вчера, " : ""
    return prefix + new Intl.DateTimeFormat("ru-RU", {
        day: "numeric", month: "short", year: "numeric"
    }).format(date)
}
