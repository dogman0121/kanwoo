type YandexAdvertisementTarget = {
    blockId: string
    renderTo: string
}

declare global {
    interface Window {
        yaContextCb?: { push: (callback: () => void) => unknown }
        Ya?: {
            Context: {
                AdvManager: {
                    render: (target: YandexAdvertisementTarget) => void
                    destroy: (target: YandexAdvertisementTarget) => void
                }
            }
        }
    }
}

export {}
