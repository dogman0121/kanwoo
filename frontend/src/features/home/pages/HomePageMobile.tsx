"use client"

import SiteLogo from "@/components/SiteLogo"
import { AppBar, IconButton, Slide, Toolbar, useScrollTrigger } from "@mui/material"
import SearchRoundedIcon from '@mui/icons-material/SearchRounded';
import NotificationsButton from "@/app/(default-layout)/_layouts/components/NotificationsButton";
import { routes } from "@/constants/routes/main.routes";
import { selectAuthProfile, selectUnredNotificationsCount } from "@/features/auth/states/auth-profile/auth-profile.slice";
import { Box } from "@mui/system"
import { useAppDispatch, useAppSelector } from "@/lib/state/hooks";
import { setSearchModalOpen } from "@/features/global/states/app/slice";
import { HomePageMap } from "../types/hero";
import HomeBlock from "../components/HomeBlock";
import Footer from "@/app/(default-layout)/_layouts/Footer";
import React, { useEffect } from "react";
import useBlockLoader from "../hooks/use-block-loader";
import { initializeMap } from "../states/home-page/slice";


function HideOnScroll({children}: {children: React.ReactElement}) {
    const trigger = useScrollTrigger();

    return (
        <Slide appear={false} direction="down" in={!trigger}>
            {children}
        </Slide>
    );
}

function Header() {
    const dispatch = useAppDispatch()
    const profile = useAppSelector(selectAuthProfile)
    const count = useAppSelector(selectUnredNotificationsCount)

    return (
        <HideOnScroll>
            <AppBar color="header" position="sticky">
                <Toolbar>
                    <Box
                        sx={{
                            width: "100%",

                            display: "flex",
                            justifyContent: "space-between"
                        }}
                    >
                        <SiteLogo />
                        <Box sx={{ display: "flex", alignItems: "center", columnGap: 2 }}>
                            {profile && (
                                <NotificationsButton
                                    count={count}
                                    href={routes.notifications.index}
                                />
                            )}
                            <IconButton
                                onClick={() => dispatch(setSearchModalOpen(true))}
                            >
                                <SearchRoundedIcon />
                            </IconButton>
                        </Box>
                    </Box>
                </Toolbar>
            </AppBar>
        </HideOnScroll>
    )
}

export default function HomePageMobile({map}: {map: HomePageMap}) {
    const dispatch = useAppDispatch()

    const { loadBlock } = useBlockLoader()
    
    useEffect(() => {
        dispatch(initializeMap({map: map}))
    }, [])
    return (
        <>
            <Header />
            <Box
                sx={{
                    display: "flex",
                    flexDirection: "column",
                    gap: 4
                }}
            >
                {map.map(item => (
                    <HomeBlock 
                        onLoad={() => {
                            loadBlock(item.hash)
                        }}
                        item={item} 
                        key={`home_page_${item.hash}`}
                    />
                ))}
            </Box>
            <Footer />
        </>
    )
}
