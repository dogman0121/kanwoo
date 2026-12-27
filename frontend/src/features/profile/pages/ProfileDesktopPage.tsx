"use client"

import { useInitializeProfilePage, ProfilePageProps } from "../hooks/useInitializeProfilePage"
import ProfileInfoModal from "../components/ProfileInfoModal"

import { selectIsSubscribed, selectProfile, selectSection } from "@/lib/state/features/profile-page/page/selectors"
import { useAppDispatch, useAppSelector } from "@/lib/state/hooks"
import { Avatar, Box, Button, Container, Grid, Paper, ToggleButton, ToggleButtonGroup, Typography } from "@mui/material"
import { setInfoModalOpen, setSection } from "@/lib/state/features/profile-page/page/slice"
import ProfileCover from "@/features/profile/components/ProfileCover"
import { routes } from "@/constants/routes/main.routes"
import Link from "next/link"
import WrappedText from "@/components/WrapperTypography"
import ShowMore from "../components/ShowMore"
import Posts from "../components/Posts"
import Collections from "../components/Collections"
import { selectAuthProfile } from "@/features/auth/states/auth-profile"
import LinkBlock from "../components/ProfileLink"



export default function ProfileDesktopPage({ profile: initialProfile, profileContext }: ProfilePageProps) {
    useInitializeProfilePage(initialProfile, profileContext)
    const dispatch = useAppDispatch()

    const authProfile = useAppSelector(selectAuthProfile)

    const profile = useAppSelector(selectProfile)
    const section = useAppSelector(selectSection)
    const isSubscribed = useAppSelector(selectIsSubscribed)

    const handleChangeSection = (
        _event: React.MouseEvent<HTMLElement>,
        newAlignment: "posts" | "collections",
    ) => {
        if (newAlignment)
            dispatch(setSection(newAlignment));
    }

    if (!profile || profile.slug !== initialProfile.slug) return null

    return (
        <>
            <Container maxWidth="lg"
                sx={{
                    containerType: "inline-size" 
                }}
            >
                <ProfileCover src={profile.cover}
                    sx={{
                        mt: 1,

                        position: "sticky",
                        top: "calc(2*(-100cqi / 9) + 2 * 54px)",
                        zIndex: 1,
                    }}
                />
                <Grid 
                    container 
                    columns={8} 
                    spacing={3}
                    sx={{
                        marginTop: "-54px"
                    }}
                >
                    <Grid size={2}>
                        <Box
                            sx={{
                                display: "flex",
                                flexDirection: "column",
                                alignItems: "center",

                                rowGap: 4,

                                position: "sticky",
                                top: "64px",
                                zIndex: 2
                            }}
                        >
                            <Avatar 
                                src={profile.avatar}
                                sx={{
                                    width: "128px",
                                    height: "128px"
                                }}
                            />
                            <Box
                                sx={{
                                    textAlign: "center"
                                }}
                            >
                                <Typography variant="caption">
                                    @{profile.slug}
                                </Typography>
                                <Typography variant="h2" sx={{lineHeight: 1}}>
                                    {profile.name}
                                </Typography>
                            
                            </Box>
                            {authProfile && authProfile.id == profile.id ?
                                <Button component={Link} href={routes.profileSettings.index} variant="contained" color="inherit" fullWidth>
                                    Редактировать
                                </Button>
                                :
                                <>
                                    {isSubscribed ? 
                                        <Button variant="contained" color="inherit" fullWidth>
                                            Отписаться
                                        </Button>
                                        :
                                        <Button variant="contained" color="primary" fullWidth>
                                            Подписаться
                                        </Button>
                                    }
                                </>
                            }
                            <Paper
                                sx={{
                                    width: "100%",
                                    borderRadius: 2
                                }}
                            >
                                <Typography
                                    variant="h3"
                                    sx={{
                                        px: 2,
                                        pt: 2
                                    }}
                                >
                                    Описание
                                </Typography>
                                <Box
                                    sx={{
                                        px: 2,
                                        py: 1
                                    }}
                                >
                                    {profile.about ? 
                                        <Box
                                            sx={{
                                                display: "flex",
                                                flexDirection: "column",
                                                gap: 1
                                            }}
                                        >
                                            <WrappedText lines={4}>{profile.about}</WrappedText>
                                            <ShowMore onClick={() => dispatch(setInfoModalOpen(true))} />
                                        </Box>
                                        :
                                        <Typography variant="caption">
                                            Нет описания
                                        </Typography>
                                    }
                                </Box>
                            </Paper>
                            {profile.links.length > 0 && (
                                <Box
                                    sx={{
                                        display: 'flex',
                                        flexDirection: "start",
                                        width: "100%",
                                        rowGap: 1,
                                        columnGap: 1,
                                        flexWrap: "wrap"
                                    }}
                                >
                                    {profile.links.map(link => (
                                        <LinkBlock link={link} key={`profile_page_link_${link.name}`}/>
                                    ))}
                                </Box>
                            )}
                            
                        </Box>
                    </Grid>
                    <Grid size={6}>
                        <ToggleButtonGroup
                            value={section}
                            exclusive
                            onChange={handleChangeSection}
                            sx={{
                                my: 2,
                                bgcolor: "background.default",

                                position: "sticky",
                                top: "64px",
                                zIndex: 2
                            }}
                        >
                            <ToggleButton value={"posts"}>
                                Посты
                            </ToggleButton>
                            <ToggleButton value={"collections"}>
                                Коллекции
                            </ToggleButton>
                        </ToggleButtonGroup>
                        <Box
                            sx={{
                                py: 3,
                                isolation: "isolate"
                            }}
                        >
                            {section == "posts" && (
                                <Posts />
                            )}
                            {section == "collections" && (
                                <Collections />
                            )}
                        </Box>
                    </Grid>
                </Grid>
            </Container>
            <ProfileInfoModal />
        </>
    )
}
