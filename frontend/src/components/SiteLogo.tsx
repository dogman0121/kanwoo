"use client"

import { SvgIcon, SvgIconProps, useColorScheme, useMediaQuery } from "@mui/material";
import Image from "next/image";

export default function SiteLogo({sx, ...props}: SvgIconProps) {
    const { mode, systemMode } = useColorScheme();

    const getLogo = () => {
        if (mode == "system")
            return systemMode
        
        return mode
    }

    return (
        <Image
            src={getLogo() == "dark" ? "/logo/kanwoo-main-dark.svg" : "/logo/kanwoo-main-light.svg"}
            alt="Логотип сайта"
            height={40}
            width={40}
            priority
        />
    )
}