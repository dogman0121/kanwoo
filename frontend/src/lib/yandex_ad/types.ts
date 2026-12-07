type AdvertisementTarget = {
    blockId: string
    renderTo: string
}

declare global {
    interface Window {
        yaContextCb?: { push: (callback: () => void) => unknown }
        Ya?: {
            Context: {
                AdvManager: {
                    render: (target: AdvertisementTarget) => void
                    destroy: (target: AdvertisementTarget) => void
                }
            }
        }
    }
}

export {}
