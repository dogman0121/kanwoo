"use client"

import { useState, type ReactNode } from "react"
import dynamic from "next/dynamic"
import {
    Box, Button, ButtonBase, IconButton, ListItemButton, ListItemText, Modal, Paper,
    Slider, Stack, Switch, ToggleButton, ToggleButtonGroup, Typography, styled, useTheme,
} from "@mui/material"
import AddRoundedIcon from "@mui/icons-material/AddRounded"
import CachedRoundedIcon from "@mui/icons-material/CachedRounded"
import ChevronRightRoundedIcon from "@mui/icons-material/ChevronRightRounded"
import CloseRoundedIcon from "@mui/icons-material/CloseRounded"
import HelpRoundedIcon from "@mui/icons-material/HelpRounded"
import RemoveRoundedIcon from "@mui/icons-material/RemoveRounded"
import ReplyRoundedIcon from "@mui/icons-material/ReplyRounded"
import ReportRoundedIcon from "@mui/icons-material/ReportRounded"
import type { AppBackdropProps } from "@/components/app/AppBackdrop"
import { routes, toHref } from "@/constants/routes/main.routes"
import { openReportDialog, openShareBackdrop } from "@/features/global/states/app/slice"
import type { ReadingModeEnum } from "@/features/translations/entities/reading-mode.enum"
import { useAppDispatch, useAppSelector } from "@/lib/state/hooks"
import useHorizontalCenter from "../../hooks/useHorizontalCenter"
import { selectCurrentChapter } from "../../states/reader/selectors"
import { selectAligment, selectReadingSettings } from "../../states/reading-settings/selectors"
import {
    setAligment, setAutoSave, setAutoScrollSpeed, setDynamiLightEnabled, setInfinityChapter, setPageNumbers,
} from "../../states/reading-settings/slice"
import { AUTO_SCROLL_MAX_SPEED, AUTO_SCROLL_MIN_SPEED, AUTO_SCROLL_SPEED_STEP } from "../../states/reading-settings/state"
import HorizontalPreview from "./HorizontalPreview"
import VerticalPreview from "./VerticalPreview"

const ReadingGuide = dynamic(() => import("./ReadingGuide"))

const SettingsPanel = styled(Paper)({
    position: "relative",
    width: "100%",
    flexShrink: 0,
    borderRadius: "16px",
    overflow: "hidden",
})

const SettingsRow = styled("div")({
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
})

function CloseButton({ label, onClose }: { label: string, onClose: () => void }) {
    return (
        <IconButton aria-label={label} onClick={onClose} sx={{ position: "absolute", right: 5, top: 5 }}>
            <CloseRoundedIcon />
        </IconButton>
    )
}

interface SettingsActionProps {
    label: string
    icon: ReactNode
    disabled?: boolean
    onClick: () => void
}

function SettingsAction({ label, icon, disabled, onClick }: SettingsActionProps) {
    return (
        <SettingsPanel>
            <ListItemButton disabled={disabled} onClick={onClick} sx={{ px: 3, py: 2 }}>
                <ListItemText>{label}</ListItemText>
                {icon}
            </ListItemButton>
        </SettingsPanel>
    )
}

interface SwitchSettingProps {
    label: string
    checked: boolean
    onChange: (checked: boolean) => void
}

function SwitchSetting({ label, checked, onChange }: SwitchSettingProps) {
    return (
        <SettingsRow>
            <Typography>{label}</Typography>
            <Switch
                slotProps={{ input: { "aria-label": label } }}
                checked={checked}
                onChange={event => onChange(event.target.checked)}
            />
        </SettingsRow>
    )
}

function SpeedSettings({ onClose }: { onClose: () => void }) {
    const dispatch = useAppDispatch()
    const { autoScrollSpeed: speed } = useAppSelector(selectReadingSettings)
    const changeSpeed = (value: number) => dispatch(setAutoScrollSpeed(value))

    return (
        <SettingsPanel sx={{ px: 3, py: 2 }}>
            <Typography id="reader-auto-scroll-speed" sx={{ fontWeight: 600, textAlign: "center", px: 3 }}>
                Скорость автопрокрутки
            </Typography>
            <Typography sx={{ mt: 2, textAlign: "center" }}>{speed}×</Typography>
            <Box sx={{ display: "flex", alignItems: "center", gap: 2 }}>
                <IconButton
                    color="inherit"
                    aria-label="Уменьшить скорость"
                    disabled={speed <= AUTO_SCROLL_MIN_SPEED}
                    onClick={() => changeSpeed(speed - AUTO_SCROLL_SPEED_STEP)}
                >
                    <RemoveRoundedIcon />
                </IconButton>
                <Slider
                    aria-labelledby="reader-auto-scroll-speed"
                    min={AUTO_SCROLL_MIN_SPEED}
                    max={AUTO_SCROLL_MAX_SPEED}
                    step={AUTO_SCROLL_SPEED_STEP}
                    value={speed}
                    getAriaValueText={(value) => `${value}×`}
                    onChange={(_, value) => {
                        if (typeof value === "number") changeSpeed(value)
                    }}
                />
                <IconButton
                    color="inherit"
                    aria-label="Увеличить скорость"
                    disabled={speed >= AUTO_SCROLL_MAX_SPEED}
                    onClick={() => changeSpeed(speed + AUTO_SCROLL_SPEED_STEP)}
                >
                    <AddRoundedIcon />
                </IconButton>
            </Box>
            <Box sx={{ display: "flex", justifyContent: "center", flexWrap: "wrap", gap: 1, mt: 1 }}>
                {[1, 0.5, 0.75, 1.25, 1.5, 2].map(preset => (
                    <Button
                        key={preset}
                        color="inherit"
                        size="small"
                        variant="contained"
                        onClick={() => changeSpeed(preset)}
                    >
                        {preset === 1 ? "1.0" : preset}
                    </Button>
                ))}
            </Box>
            <CloseButton label="Вернуться к настройкам" onClose={onClose} />
        </SettingsPanel>
    )
}

function ModeSelector() {
    const dispatch = useAppDispatch()
    const alignment = useAppSelector(selectAligment)

    return (
        <Stack sx={{ gap: "5px" }}>
            <Typography>Режим чтения</Typography>
            <ToggleButtonGroup
                exclusive
                value={alignment}
                onChange={(_, mode) => {
                    if (mode) dispatch(setAligment(mode))
                }}
                sx={{
                    "& .MuiToggleButton-root": { border: "none", flexDirection: "column" },
                    "& .MuiToggleButtonGroup-grouped.MuiToggleButton-root": { borderRadius: "8px" },
                }}
            >
                <ToggleButton value="auto">
                    <Box sx={{ height: 64, width: "100%", display: "grid", placeItems: "center" }}>
                        <CachedRoundedIcon color="disabled" sx={{ width: 48, height: 48 }} />
                    </Box>
                    <Typography variant="caption" color="textSecondary">Авто</Typography>
                </ToggleButton>
                <ToggleButton value="horizontal">
                    <HorizontalPreview />
                    <Typography variant="caption" color="textSecondary">Влево</Typography>
                </ToggleButton>
                <ToggleButton value="vertical">
                    <VerticalPreview />
                    <Typography variant="caption" color="textSecondary">Вниз</Typography>
                </ToggleButton>
            </ToggleButtonGroup>
        </Stack>
    )
}

function MainSettings({ onSpeed, onClose }: { onSpeed: () => void, onClose: () => void }) {
    const dispatch = useAppDispatch()
    const settings = useAppSelector(selectReadingSettings)

    return (
        <SettingsPanel sx={{ px: 3, py: 2 }}>
            <Typography sx={{ fontWeight: 600, textAlign: "center" }}>Настройки</Typography>
            <Stack sx={{ mt: "15px", gap: 2 }}>
                <ModeSelector />
                <SwitchSetting
                    label="Автосохранение"
                    checked={settings.autoSave}
                    onChange={checked => dispatch(setAutoSave(checked))}
                />
                <SwitchSetting
                    label="Показывать прогресс"
                    checked={settings.pageNumbers}
                    onChange={checked => dispatch(setPageNumbers(checked))}
                />
                <SwitchSetting
                    label="Бесконечная глава"
                    checked={settings.infinityChapter}
                    onChange={checked => dispatch(setInfinityChapter(checked))}
                />
                <SwitchSetting
                    label="Динамическое свечение"
                    checked={settings.dynamiLightEnabled}
                    onChange={checked => dispatch(setDynamiLightEnabled(checked))}
                />
                <SettingsRow>
                    <Typography>Скорость автопрокрутки</Typography>
                    <ButtonBase
                        aria-label={`Скорость автопрокрутки: ${settings.autoScrollSpeed}×`}
                        disableRipple
                        onClick={onSpeed}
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
                </SettingsRow>
            </Stack>
            <CloseButton label="Закрыть настройки" onClose={onClose} />
        </SettingsPanel>
    )
}

interface ReadingSettingsProps extends AppBackdropProps {
    readingMode: ReadingModeEnum | null
}

export default function ReadingSettings({ open, ...props }: ReadingSettingsProps) {
    return open ? <SettingsDialog {...props} /> : null
}

function SettingsDialog({ readingMode, onClose }: Omit<ReadingSettingsProps, "open">) {
    const dispatch = useAppDispatch()
    const theme = useTheme()
    const left = useHorizontalCenter()
    const chapter = useAppSelector(selectCurrentChapter)
    const [view, setView] = useState<"settings" | "speed" | "guide">("settings")

    if (!chapter) return null

    const close = view === "settings" ? onClose : () => setView("settings")
    if (view === "guide" && readingMode) {
        return <ReadingGuide readingMode={readingMode} onClose={close} />
    }

    const shareChapter = () => {
        const href = toHref(routes.chapters.item, { id: chapter.id.toString() })
        dispatch(openShareBackdrop(href))
    }

    const reportChapter = () => {
        dispatch(openReportDialog({ type: "chapter", entityID: chapter.id }))
    }

    return (
        <Modal
            open
            onClose={close}
            sx={{ zIndex: theme.zIndex.drawer + 1 }}
        >
            <Box
                className="mui-fixed"
                onClick={(event) => event.stopPropagation()}
                sx={{
                    position: "absolute",
                    maxWidth: "600px",
                    maxHeight: "100dvh",
                    overflowY: "auto",
                    width: "100%",
                    bottom: 0,
                    left,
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
                {view === "speed" ? (
                    <SpeedSettings onClose={close} />
                ) : (
                    <>
                        <MainSettings onSpeed={() => setView("speed")} onClose={close} />
                        <SettingsAction
                            label="Как читать"
                            icon={<HelpRoundedIcon />}
                            disabled={!readingMode}
                            onClick={() => setView("guide")}
                        />
                        <SettingsAction label="Поделиться" icon={<ReplyRoundedIcon />} onClick={shareChapter} />
                        <SettingsAction label="Пожаловаться" icon={<ReportRoundedIcon />} onClick={reportChapter} />
                    </>
                )}
            </Box>
        </Modal>
    )
}
