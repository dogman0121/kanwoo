import { useAppDispatch, useAppSelector } from "@/lib/state/hooks"
import { selectAuthProfile } from "@/features/auth/states/auth-profile"
import { iconButtonClasses } from "@mui/material/IconButton"
import { useEffect } from "react";
import { Swiper, SwiperSlide } from "swiper/react";
import { FreeMode, Navigation } from "swiper/modules";
import "swiper/css"
import "swiper/css/free-mode"
import "swiper/css/mousewheel"
import "swiper/css/navigation"
import "swiper/css/free-mode"
import Carousel from "@/features/home/components/ui/Carousel";
import CarouselTitle from "@/features/home/components/ui/CarouselTitle";
import useSwitchButtons from "../../../hooks/use-switch-buttons";
import ReadingProgressItem from "./ReadingProgressItem";
import { Container, Stack } from "@mui/material";
import { deleteReadingProgress, loadBlocks, selectBlockByHash } from "@/features/home/states/home-page/slice";
import { range } from "lodash";
import ReadingProgressSkeleton from "./ReadingProgressSkeleton";
import { ReadingProgressesBlock } from "@/features/home/types/hero";


export default function ReadingProgress({ hash }: { hash: string }) {
    const {
        nextButton,
        prevButton
    } = useSwitchButtons()

    const dispatch = useAppDispatch()
    const profileId = useAppSelector(selectAuthProfile)?.id

    const block = useAppSelector(state => selectBlockByHash(state, hash))

    const status = block?.status

    const progresses = (block?.data as ReadingProgressesBlock | undefined)?.data ?? []

    useEffect(() => {
        if (profileId === undefined || status !== "idle") return
        dispatch(loadBlocks([hash]))
    }, [dispatch, hash, profileId, status])

    if (profileId === undefined || (status === "loaded" && progresses.length === 0))
        return null

    return (
        <Container maxWidth="lg">
            <Carousel>
                <CarouselTitle
                    prevButtonRef={prevButton}
                    nextButtonRef={nextButton}
                >
                    Продолжить чтение
                </CarouselTitle>
                <Swiper
                    modules={[FreeMode, Navigation]}
                    spaceBetween={15}
                    navigation={{
                        enabled: true,
                        nextEl: nextButton.current,
                        prevEl: prevButton.current,
                        disabledClass: iconButtonClasses.disabled
                    }}
                    draggable={true}
                    breakpoints={{
                        0: {
                            slidesPerView: 1.25,
                            spaceBetween: 10,
                        },
                        480: {
                            slidesPerView: 1.7,
                            spaceBetween: 12,
                        },
                        640: {
                            slidesPerView: 2.2,
                            spaceBetween: 12,
                        },
                        880: {
                            slidesPerView: 3.15,
                            spaceBetween: 16,
                        },
                        1024: {
                            slidesPerView: 3.5, // или 4, если есть кнопки навигации по краям
                            spaceBetween: 16,
                        },
                    }}
                    style={{
                        width: "100%",
                    }}
                >
                    <Stack
                        direction="row"
                        spacing={2}
                    >
                        {status !== "loaded" ?
                            range(0, 6).map(idx => (
                                <SwiperSlide key={`home_page_reading_progress_stub_${idx}`}>
                                    <ReadingProgressSkeleton/>
                                </SwiperSlide>
                            ))
                            :
                            progresses.map(progress => (
                                <SwiperSlide key={`home_page_progress_${progress.id}`}>
                                    <ReadingProgressItem
                                        progress={progress}
                                        onDelete={() => {
                                            dispatch(deleteReadingProgress({ hash, progressId: progress.id }))
                                        }}
                                    />
                                </SwiperSlide>
                            )) 
                        }
                    </Stack>
                </Swiper>
            </Carousel>
        </Container>
    )
}
