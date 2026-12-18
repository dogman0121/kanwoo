"use client"

import { ReadingModeEnum } from "@/features/translations/entities/reading-mode.enum"
import ChevronLeftRoundedIcon from "@mui/icons-material/ChevronLeftRounded"
import ChevronRightRoundedIcon from "@mui/icons-material/ChevronRightRounded"
import CloseRoundedIcon from "@mui/icons-material/CloseRounded"
import { Box, Button, IconButton, Modal, Typography } from "@mui/material"
import { A11y, Pagination } from "swiper/modules"
import { Swiper, SwiperSlide, useSwiper } from "swiper/react"
import "swiper/css"
import "swiper/css/pagination"

const mangaExamples = [
    { src: "/reader/manga-1.svg", alt: "Косые границы кадров" },
    { src: "/reader/manga-2.svg", alt: "Два ряда кадров" },
    { src: "/reader/manga-3.svg", alt: "Крупный кадр справа" },
    { src: "/reader/manga-4.svg", alt: "Широкий первый кадр" },
]

const paginationClass = "reading-guide-pagination"

function GuideNavigation() {
    const swiper = useSwiper()

    return (
        <Box sx={{ display: "flex", alignItems: "center", justifyContent: "space-between", mt: 1 }}>
            <IconButton aria-label="Предыдущий пример" onClick={() => swiper.slidePrev()}>
                <ChevronLeftRoundedIcon />
            </IconButton>
            <Box className={paginationClass} sx={{ display: "flex", justifyContent: "center" }} />
            <IconButton aria-label="Следующий пример" onClick={() => swiper.slideNext()}>
                <ChevronRightRoundedIcon />
            </IconButton>
        </Box>
    )
}

function MangaCarousel() {
    return (
        <Swiper
            modules={[Pagination, A11y]}
            pagination={{ el: `.${paginationClass}`, clickable: true }}
            a11y={{ paginationBulletMessage: "Пример {{index}}" }}
            spaceBetween={16}
            threshold={0}
            rewind
        >
            {mangaExamples.map(({ src, alt }) => (
                <SwiperSlide key={src}>
                    <Box component="img" src={src} alt={alt} draggable={false} />
                </SwiperSlide>
            ))}
            <Box slot="container-end">
                <GuideNavigation />
            </Box>
        </Swiper>
    )
}

interface ReadingGuideProps {
    readingMode: ReadingModeEnum
    onClose: () => void
}

export default function ReadingGuide({ readingMode, onClose }: ReadingGuideProps) {
    return (
        <Modal
            open
            onClose={onClose}
            onClick={event => event.stopPropagation()}
            sx={{ display: "flex", alignItems: "center", justifyContent: "center" }}
        >
            <Box
                role="dialog"
                aria-modal="true"
                aria-labelledby="reading-guide-title"
                sx={{
                    position: "relative",
                    width: "calc(100% - 32px)",
                    maxWidth: 400,
                    maxHeight: "calc(100dvh - 32px)",
                    overflowY: "auto",
                    outline: 0,
                    color: "common.white",
                    px: 3,
                    py: 2,
                    "& img": {
                        display: "block", width: "100%", maxWidth: 300, mx: "auto",
                        maxHeight: "max(180px, 100dvh - 250px)", objectFit: "contain",
                    },
                    "& .swiper": {
                        "--swiper-pagination-color": theme => theme.palette.primary.main,
                        "--swiper-pagination-bullet-inactive-color": "currentColor",
                    },
                }}
            >
                <Typography id="reading-guide-title" sx={{ fontWeight: 600, fontSize: "16px", textAlign: "center", mb: 2 }}>
                    Как читать
                </Typography>
                <IconButton
                    aria-label="Вернуться к настройкам"
                    onClick={onClose}
                    sx={{ position: "absolute", right: 5, top: 5 }}
                >
                    <CloseRoundedIcon />
                </IconButton>
                {readingMode === ReadingModeEnum.HORIZONTAL ? (
                    <MangaCarousel />
                ) : (
                    <Box component="img" src="/reader/scroll.svg" alt="Порядок чтения кадров сверху вниз" />
                )}
                <Button fullWidth color="primary" variant="contained" sx={{ mt: 2 }} onClick={onClose}>
                    Понятно
                </Button>
            </Box>
        </Modal>
    )
}
