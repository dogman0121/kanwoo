"use client"

import { AppBackdropProps } from "@/components/app/AppBackdrop";
import { useAppDispatch, useAppSelector } from "@/lib/state/hooks";
import { Backdrop, Box, BoxProps, IconButton, ListItemButton, ListItemText, Modal, Paper, PaperProps, styled, SvgIcon, Switch, ToggleButton, ToggleButtonGroup, ToggleButtonGroupProps, Typography, useTheme } from "@mui/material";
import { ChangeEvent, Children, MouseEvent, useState } from "react";
import ReportRoundedIcon from "@mui/icons-material/ReportRounded"
import ReplyRoundedIcon from "@mui/icons-material/ReplyRounded"
import CloseRoundedIcon from "@mui/icons-material/CloseRounded"
import CachedRoundedIcon from '@mui/icons-material/CachedRounded';
import SpeedRoundedIcon from '@mui/icons-material/SpeedRounded';
import Slider from "@mui/material/Slider";
import { openReportDialog, openShareBackdrop } from "@/features/global/states/app/slice";
import { selectReadingSettings } from "../../states/reading-settings/selectors";
import { selectCurrentChapter } from "../../states/reader/selectors";
import { setAligment, setAutoSave, setAutoScrollSpeed, setInfinityChapter, setPageNumbers } from "../../states/reading-settings/slice";
import { routes, toHref } from "@/constants/routes/main.routes";
import HorizontalPreview from "./HorizontalPreview";
import VerticalPreview from "./VerticalPreview";
import { COMMENTS_DRAWER_WIDTH } from "@/constants/chapter-page";
import useOffsetEnabled from "../../hooks/useOffsetEnabled";
import useHorizontalCenter from "../../hooks/useHorizontalCenter";
import { AUTO_SCROLL_MAX_SPEED, AUTO_SCROLL_MIN_SPEED, AUTO_SCROLL_SPEED_STEP } from "../../states/reading-settings/state";

function BackdropBody({sx, ...props}: PaperProps) {
    return (
        <Paper
            elevation={1}
            sx={{
                width: "100%",
                borderRadius: "16px",
                px: 3,
                py: 2,
                overflow: "hidden",

                ...sx
            }}
            {...props}
        />
    )
}

const BackdropListButton = styled(ListItemButton)(({theme}) => ({
    paddingLeft: theme.spacing(3),
    paddingRight: theme.spacing(3),
    paddingTop: theme.spacing(2),
    paddingBottom: theme.spacing(2)
}))

function SwitchSetting({children}: {children: React.ReactNode}) {
    return (
        <Box
            sx={{
                display: "flex",
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center"
            }}
        >
            {Children.map(children, c => c)}
        </Box>
    )
}

function ToggleSettingLabel({label}: {label:string}) {
    return (
        <Typography 
            variant="caption"
            color="textSecondary"
            sx={{
                textAlign: "center" 
            }}
        >
            {label}
        </Typography>
    )
}


export default function ReadingSettings({open, onClose}: AppBackdropProps) {
    const dispatch = useAppDispatch()
    const theme = useTheme()
    
    const settings = useAppSelector(selectReadingSettings)
    const currChapter = useAppSelector(selectCurrentChapter)
    const leftStyle = useHorizontalCenter()

    const handleOpenShare = () => {
        if (!currChapter) return

        dispatch(openShareBackdrop(toHref(routes.chapters.item, {id: currChapter.id.toString()})))
    }

    const handleOpenReport = () => {
        if (!currChapter) return
        
        dispatch(openReportDialog({"type": "chapter", entityID: currChapter.id}))
    }

    if (!currChapter)
        return
    
    return (
        <>
            <Modal
                open={open}
                onClick={onClose}
                sx={{
                    zIndex: theme.zIndex.drawer + 1
                }}
            >
                <Box
                    className="mui-fixed"
                    onClick={(event) => event.stopPropagation()}
                    sx={{
                        position: "absolute",
                        maxWidth: "600px",
                        width: "100%",
                        bottom: "0",
                        left: leftStyle,
                        transform: "translate(-50%)",
                        transition: theme.transitions.create(["left"], {
                            easing: theme.transitions.easing.sharp,
                            duration: theme.transitions.duration.leavingScreen,
                        }),
                        p: "10px",

                        display: "flex",
                        flexDirection: "column",
                        gap: "10px"
                    }}
                >
                    <BackdropBody
                        sx={{
                            position: "relative"
                        }}
                    >
                        <Typography sx={{fontWeight: 600, textAlign: "center"}}>Настройки</Typography>
                        <Box
                            sx={{
                                mt: "15px",
                                display: "flex",
                                flexDirection: "column",
                                gap: 2
                            }}
                        >
                            <Box
                                sx={{
                                    display: "flex",
                                    flexDirection: "column",
                                    gap: "5px"
                                }}
                            >
                                <Typography>Режим чтения</Typography>
                                <ToggleButtonGroup
                                    value={settings.aligment}
                                    exclusive
                                    onChange={(_event: MouseEvent<HTMLElement>, newVariant: string) => {
                                        if (newVariant)
                                            dispatch(setAligment(newVariant))
                                    }}
                                    sx={{
                                        ".MuiToggleButton-root": {
                                            border: "none",

                                            "&.MuiToggleButtonGroup-lastButton, &.MuiToggleButtonGroup-firstButton, &.MuiToggleButtonGroup-middleButton": {
                                                borderTopLeftRadius: "8px",
                                                borderBottomLeftRadius: "8px",
                                                borderTopRightRadius: "8px",
                                                borderBottomRightRadius: "8px"
                                            }
                                        }
                                    }}
                                >
                                    <ToggleButton
                                        value={"auto"}
                                        sx={{
                                            flexDirection: "column"
                                        }}
                                    >
                                        <Box
                                            sx={{
                                                height: "64px",
                                                width: "100%",

                                                display: "flex",
                                                alignItems: "center",
                                                justifyContent: "center"
                                            }}
                                        >
                                            <SvgIcon color="disabled"
                                                sx={{
                                                    height: "48px",
                                                    width: "48px"
                                                }}
                                            >
                                                <CachedRoundedIcon />
                                            </SvgIcon>
                                        </Box>
                                        <ToggleSettingLabel label="Авто" />
                                    </ToggleButton>
                                    <ToggleButton 
                                        value={"horizontal"} 
                                        key={"horizontal"}
                                        sx={{
                                            flexDirection: "column"
                                        }}
                                    >
                                        <HorizontalPreview />
                                        <ToggleSettingLabel label="Влево" />
                                    </ToggleButton>
                                    <ToggleButton 
                                        value={"vertical"} 
                                        key={"vertical"}
                                        sx={{
                                            flexDirection: "column"
                                        }}
                                    >
                                        <VerticalPreview />
                                        <ToggleSettingLabel label="Вниз" />
                                    </ToggleButton>
                                </ToggleButtonGroup>
                            </Box>
                            <SwitchSetting>
                                <Typography>
                                    Автосохранение
                                </Typography>
                                <Switch 
                                    checked={settings.autoSave}
                                    onChange={(event: ChangeEvent<HTMLInputElement>) => {
                                        dispatch(setAutoSave(event.target.checked))
                                    }}
                                />
                            </SwitchSetting>
                            <SwitchSetting>
                                <Typography>
                                    Показывать прогресс
                                </Typography>
                                <Switch 
                                    checked={settings.pageNumbers}
                                    onChange={(event: ChangeEvent<HTMLInputElement>) => {
                                        dispatch(setPageNumbers(event.target.checked))
                                    }}
                                />
                            </SwitchSetting>
                            <SwitchSetting>
                                <Typography>
                                    Бесконечная глава
                                </Typography>
                                <Switch 
                                    checked={settings.infinityChapter}
                                    onChange={(event: ChangeEvent<HTMLInputElement>) => {
                                        dispatch(setInfinityChapter(event.target.checked))
                                    }}
                                />
                            </SwitchSetting>
                            <Box>
                                <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                                    <SpeedRoundedIcon />
                                    <Typography id="reader-auto-scroll-speed">Скорость автопрокрутки</Typography>
                                    <Typography sx={{ ml: "auto" }}>{settings.autoScrollSpeed}×</Typography>
                                </Box>
                                <Slider
                                    aria-labelledby="reader-auto-scroll-speed"
                                    min={AUTO_SCROLL_MIN_SPEED}
                                    max={AUTO_SCROLL_MAX_SPEED}
                                    step={AUTO_SCROLL_SPEED_STEP}
                                    value={settings.autoScrollSpeed}
                                    getAriaValueText={(value) => `${value}×`}
                                    onChange={(_, value) => {
                                        if (typeof value === "number") dispatch(setAutoScrollSpeed(value))
                                    }}
                                />
                            </Box>
                        </Box>
                        <IconButton
                            sx={{
                                position: "absolute",
                                right: "5px",
                                top: "5px"
                            }}
                            onClick={onClose}   
                        >
                            <CloseRoundedIcon />
                        </IconButton>
                    </BackdropBody>
                    <BackdropBody
                        sx={{
                            p: "0"
                        }}
                    >
                        <BackdropListButton
                            onClick={handleOpenShare}
                        >
                            <ListItemText>
                                Поделиться
                            </ListItemText>
                            <ReplyRoundedIcon />
                        </BackdropListButton>
                    </BackdropBody>
                    <BackdropBody
                        sx={{
                            p: "0"
                        }}
                    >
                        <BackdropListButton
                            onClick={handleOpenReport}
                        >
                            <ListItemText>
                                Пожаловаться
                            </ListItemText>
                            <ReportRoundedIcon />
                        </BackdropListButton>
                    </BackdropBody>
                </Box>
            </Modal>
        </>
    )
}
