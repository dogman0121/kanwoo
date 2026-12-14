"use client"

import { AppBackdropProps } from "@/components/app/AppBackdrop";
import { useAppDispatch, useAppSelector } from "@/lib/state/hooks";
import { Box, Button, ButtonBase, IconButton, ListItemButton, ListItemText, Modal, Paper, PaperProps, styled, SvgIcon, Switch, ToggleButton, ToggleButtonGroup, Typography, useTheme } from "@mui/material";
import { ChangeEvent, Children, MouseEvent, useEffect, useState } from "react";
import ReportRoundedIcon from "@mui/icons-material/ReportRounded"
import ReplyRoundedIcon from "@mui/icons-material/ReplyRounded"
import CloseRoundedIcon from "@mui/icons-material/CloseRounded"
import CachedRoundedIcon from '@mui/icons-material/CachedRounded';
import ChevronRightRoundedIcon from '@mui/icons-material/ChevronRightRounded';
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import RemoveRoundedIcon from '@mui/icons-material/RemoveRounded';
import Slider from "@mui/material/Slider";
import { openReportDialog, openShareBackdrop } from "@/features/global/states/app/slice";
import { selectReadingSettings } from "../../states/reading-settings/selectors";
import { selectCurrentChapter } from "../../states/reader/selectors";
import { setAligment, setAutoSave, setAutoScrollSpeed, setDynamiLightEnabled, setInfinityChapter, setPageNumbers } from "../../states/reading-settings/slice";
import { routes, toHref } from "@/constants/routes/main.routes";
import HorizontalPreview from "./HorizontalPreview";
import VerticalPreview from "./VerticalPreview";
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
    const [speedSettingsOpen, setSpeedSettingsOpen] = useState(false)

    useEffect(() => {
        if (!open) setSpeedSettingsOpen(false)
    }, [open])

    const handleClose = () => {
        if (speedSettingsOpen) setSpeedSettingsOpen(false)
        else onClose?.()
    }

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
                onClose={handleClose}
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
                    {speedSettingsOpen ? (
                    <BackdropBody sx={{ position: "relative" }}>
                        <Typography id="reader-auto-scroll-speed" sx={{ fontWeight: 600, textAlign: "center", px: 3 }}>
                            Скорость автопрокрутки
                        </Typography>
                        <Typography sx={{ mt: 2, textAlign: "center" }}>{settings.autoScrollSpeed}×</Typography>
                        <Box sx={{ display: "flex", alignItems: "center", gap: 2 }}>
                            <IconButton
                                color="inherit"
                                aria-label="Уменьшить скорость"
                                disabled={settings.autoScrollSpeed <= AUTO_SCROLL_MIN_SPEED}
                                onClick={() => dispatch(setAutoScrollSpeed(settings.autoScrollSpeed - AUTO_SCROLL_SPEED_STEP))}
                            >
                                <RemoveRoundedIcon />
                            </IconButton>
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
                            <IconButton
                                color="inherit"
                                aria-label="Увеличить скорость"
                                disabled={settings.autoScrollSpeed >= AUTO_SCROLL_MAX_SPEED}
                                onClick={() => dispatch(setAutoScrollSpeed(settings.autoScrollSpeed + AUTO_SCROLL_SPEED_STEP))}
                            >
                                <AddRoundedIcon />
                            </IconButton>
                        </Box>
                        <Box sx={{ display: "flex", justifyContent: "center", flexWrap: "wrap", gap: 1, mt: 1 }}>
                            {[1, 0.5, 0.75, 1.25, 1.5, 2].map(speed => (
                                <Button
                                    key={speed}
                                    color="inherit"
                                    size="small"
                                    variant="contained"
                                    onClick={() => dispatch(setAutoScrollSpeed(speed))}
                                >
                                    {speed === 1 ? "1.0" : speed}
                                </Button>
                            ))}
                        </Box>
                        <IconButton
                            aria-label="Вернуться к настройкам"
                            sx={{ position: "absolute", right: "5px", top: "5px" }}
                            onClick={handleClose}
                        >
                            <CloseRoundedIcon />
                        </IconButton>
                    </BackdropBody>
                    ) : (
                    <>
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
                            <SwitchSetting>
                                <Typography>Динамическое свечение</Typography>
                                <Switch
                                    slotProps={{ input: { "aria-label": "Динамическое свечение" } }}
                                    checked={settings.dynamiLightEnabled}
                                    onChange={event => dispatch(setDynamiLightEnabled(event.target.checked))}
                                />
                            </SwitchSetting>
                            <SwitchSetting>
                                <Typography>Скорость автопрокрутки</Typography>
                                <ButtonBase
                                    aria-label={`Скорость автопрокрутки: ${settings.autoScrollSpeed}×`}
                                    disableRipple
                                    onClick={() => setSpeedSettingsOpen(true)}
                                    sx={{
                                        color: "text.secondary",
                                        py: 1,
                                        gap: 0,
                                        "&.Mui-focusVisible": { outline: "2px solid currentColor", outlineOffset: 2 }
                                    }}
                                >
                                    <Typography>{settings.autoScrollSpeed}×</Typography>
                                    <ChevronRightRoundedIcon fontSize="small" />
                                </ButtonBase>
                            </SwitchSetting>
                        </Box>
                        <IconButton
                            sx={{
                                position: "absolute",
                                right: "5px",
                                top: "5px"
                            }}
                            aria-label="Закрыть настройки"
                            onClick={handleClose}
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
                    </>
                    )}
                </Box>
            </Modal>
        </>
    )
}
