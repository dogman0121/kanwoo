"use client"

import { ImgHTMLAttributes, useState } from "react";
import LinkRoundedIcon from "@mui/icons-material/LinkRounded";

export default function LinkImage({ link, width = 20, height = 20, alt = "", style, onError, ...props }: { link: string } & ImgHTMLAttributes<HTMLImageElement>) {
    const [failedSrc, setFailedSrc] = useState<string | null>(null)
    // const faviconSrc = `https://www.google.com/s2/favicons?domain=${encodeURIComponent(new URL(link).hostname)}&sz=64`
    const faviconSrc = `https://icon.horse/icon/${encodeURIComponent(new URL(link).hostname)}/64?fallback=404`

    if (failedSrc === faviconSrc) {
        return (
            <LinkRoundedIcon
                className={props.className}
                titleAccess={alt || undefined}
                style={{ width, height, ...style }}
            />
        )
    }

    return (
        <img
            {...props}
            src={faviconSrc}
            alt={alt}
            width={width}
            height={height}
            style={{ objectFit: "contain", ...style }}
            onError={event => {
                setFailedSrc(faviconSrc)
                onError?.(event)
            }}
        />
    )
}
