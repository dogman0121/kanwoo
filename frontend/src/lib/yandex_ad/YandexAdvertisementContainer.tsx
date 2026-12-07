import Script from "next/script"

export default function YandexAdvertisementContainer({
    enabled
}: {
    enabled: boolean
}) {

    if (!enabled)
        return null
    
    return (
        <>
            <Script id="yandex-ad-queue" strategy="beforeInteractive">
                {`window.yaContextCb = window.yaContextCb || [];`}
            </Script>
            <Script src="https://yandex.ru/ads/system/context.js" strategy="afterInteractive" />
        </>
    )
}
