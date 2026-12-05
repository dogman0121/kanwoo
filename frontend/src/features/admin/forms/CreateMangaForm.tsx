"use client"

import { Controller, useForm } from "react-hook-form"
import { Grid, Stack } from "@mui/material"
import PrivacySelect, { Privacy } from "@/components/PrivacySelect"
import MangaAdult from "@/features/manga/forms/components/MangaAdult"
import MangaBackground from "@/features/studio/components/ui/manga/Background"
import MangaDescription from "@/features/manga/forms/components/MangaDescription"
import MangaGenres from "@/features/manga/forms/components/MangaGenres"
import MangaName from "@/features/manga/forms/components/MangaName"
import MangaNameTranslations from "@/features/manga/forms/components/MangaNameTranslations"
import MangaPoster from "@/features/studio/components/ui/manga/Poster"
import MangaPromoBackground from "@/features/studio/components/ui/manga/PromoBackground"
import MangaPromoLogo from "@/features/studio/components/ui/manga/PromoLogo"
import MangaPromoName from "@/features/studio/components/ui/manga/PromoName"
import MangaSlug from "@/features/manga/forms/components/MangaSlug"
import MangaStatus from "@/features/manga/forms/components/MangaStatus"
import MangaType from "@/features/manga/forms/components/MangaType"
import MangaYear from "@/features/manga/forms/components/MangaYear"
import { createManga, loadMangaList, saveManga, searchMangaAuthors } from "../states/manga.slice"
import { getMangaCreateDefaults } from "@/features/manga/forms/manga-create-defaults"
import { selectMeta } from "@/features/global/states/meta/meta.slice"
import { useAppDispatch, useAppSelector } from "@/lib/state/hooks"
import ProfileSelectWithSearch, { type ProfileOption } from "../components/ProfileSelectWithSearch"
import type AdminManga from "@/types/admin/manga/manga"
import { useCallback } from "react"
import { useRouter } from "next/navigation"

const promoInputs = {
    promo_name: MangaPromoName,
    promo_logo: MangaPromoLogo,
    promo_background: MangaPromoBackground,
}

const promoFields = Object.keys(promoInputs) as (keyof typeof promoInputs)[]
const slugPattern = /^[a-zA-Z0-9_-]+$/
const slugPatternError = "Используйте латинские буквы, цифры, дефис или подчёркивание"

export interface CreateMangaFormSchema {
    poster: string | File | null
    background: string | File | null
    promo_name: string | File | null
    promo_logo: string | File | null
    promo_background: string | File | null
    name: string
    slug: string
    description: string
    privacy: number
    status: number | ""
    type: number | ""
    adult: number | ""
    year: number | ""
    genres: number[]
    name_translations: { lang_id: number; name: string }[]
    author: ProfileOption | null
}

function getDefaultValues(defaults: ReturnType<typeof getMangaCreateDefaults>, manga?: AdminManga): CreateMangaFormSchema {
    return {
        name: manga?.name ?? "",
        slug: manga?.slug ?? "",
        description: manga?.description ?? "",
        privacy: manga?.privacy?.id ?? Privacy.PRIVATE,
        type: manga ? manga.type?.id ?? "" : defaults.typeId,
        status: manga ? manga.status?.id ?? "" : defaults.statusId,
        adult: manga?.adult?.id ?? "",
        year: manga ? manga.year ?? "" : defaults.year,
        genres: manga?.genres.map(genre => genre.id) ?? [],
        name_translations: manga?.name_translations.map(item => ({ lang_id: item.lang?.id ?? 0, name: item.name })) ?? [],
        poster: manga?.poster?.medium ?? null,
        background: manga?.background ?? null,
        promo_name: manga?.promo_name ?? null,
        promo_logo: manga?.promo_logo ?? null,
        promo_background: manga?.promo_background ?? null,
        author: manga?.author ?? null,
    }
}

export function useCreateMangaForm(manga?: AdminManga) {
    const dispatch = useAppDispatch()
    const router = useRouter()
    const defaults = getMangaCreateDefaults(useAppSelector(selectMeta)?.manga)
    const { control, handleSubmit, reset, setError, formState } = useForm<CreateMangaFormSchema>({
        defaultValues: getDefaultValues(defaults, manga),
        mode: "onChange",
    })
    const searchProfiles = useCallback(
        (query: string) => dispatch(searchMangaAuthors(query)).unwrap(),
        [dispatch],
    )

    const submit = handleSubmit(async values => {
        if (manga) {
            const result = await dispatch(saveManga({ slug: manga.slug, values }))
            if (saveManga.fulfilled.match(result)) {
                const saved = result.payload.data
                reset(getDefaultValues(defaults, saved))
                if (saved.slug !== manga.slug) router.replace("/admin/manga/" + encodeURIComponent(saved.slug))
            } else if (result.payload?.slug?.length) {
                setError("slug", { message: result.payload.slug[0] })
            }
        } else {
            const result = await dispatch(createManga(values))
            if (createManga.fulfilled.match(result)) {
                reset()
                await dispatch(loadMangaList())
            }
        }
    })

    return {
        control,
        submit,
        searchProfiles,
        editing: !!manga,
        isSubmitting: formState.isSubmitting,
        isValid: formState.isValid,
        isDirty: formState.isDirty,
    }
}

export default function CreateMangaForm({
    id,
    control,
    submit,
    isSubmitting,
    searchProfiles,
    editing,
}: ReturnType<typeof useCreateMangaForm> & { id: string }) {
    return (
        <Stack component="form" id={id} spacing={3} onSubmit={submit} noValidate>
            <Controller
                name="poster"
                control={control}
                render={({ field: { value, onChange } }) => (
                    <MangaPoster value={value} onChange={onChange} />
                )}
            />
            <Controller
                name="name"
                control={control}
                rules={{ validate: value => Boolean(value.trim()) || "Введите название" }}
                render={({ field: { ref, ...field }, fieldState: { invalid, error } }) => (
                    <MangaName
                        {...field}
                        inputRef={ref}
                        error={invalid}
                        helperText={error?.message}
                    />
                )}
            />
            <Controller
                name="privacy"
                control={control}
                render={({ field }) => (
                    <PrivacySelect {...field} sx={{ maxWidth: "400px" }} />
                )}
            />
            <Controller
                name="slug"
                control={control}
                rules={{
                    required: editing ? "Введите тег" : false,
                    pattern: {
                        value: slugPattern,
                        message: slugPatternError,
                    },
                }}
                render={({ field: { ref, ...field }, fieldState: { invalid, error } }) => (
                    <MangaSlug
                        {...field}
                        inputRef={ref}
                        required={editing}
                        showAvailability={false}
                        error={invalid}
                        helperText={error?.message}
                    />
                )}
            />
            <Controller
                name="name_translations"
                control={control}
                render={({ field }) => (
                    <MangaNameTranslations
                        value={field.value}
                        onChange={field.onChange}
                    />
                )}
            />
            <Controller
                name="description"
                control={control}
                rules={{
                    maxLength: { value: 1000, message: "Максимум 1000 символов" },
                }}
                render={({ field: { ref, ...field }, fieldState: { invalid, error } }) => (
                    <MangaDescription
                        {...field}
                        inputRef={ref}
                        error={invalid}
                        helperText={error?.message}
                    />
                )}
            />
            <Grid
                container
                columnSpacing={3}
                rowSpacing={2}
                columns={{ md: 3, xs: 1 }}
            >
                <Grid size={1}>
                    <Controller
                        name="type"
                        control={control}
                        render={({ field }) => (
                            <MangaType label="Тип" {...field} />
                        )}
                    />
                </Grid>
                <Grid size={1}>
                    <Controller
                        name="status"
                        control={control}
                        render={({ field }) => (
                            <MangaStatus label="Статус" {...field} />
                        )}
                    />
                </Grid>
                <Grid size={1}>
                    <Controller
                        name="year"
                        control={control}
                        render={({ field: { ref, ...field } }) => (
                            <MangaYear {...field} inputRef={ref} />
                        )}
                    />
                </Grid>
                <Grid size={1}>
                    <Controller
                        name="adult"
                        control={control}
                        render={({ field }) => (
                            <MangaAdult allowEmpty {...field} />
                        )}
                    />
                </Grid>
            </Grid>
            <Controller
                name="genres"
                control={control}
                render={({ field }) => (
                    <MangaGenres
                        value={field.value}
                        onChange={field.onChange}
                    />
                )}
            />
            <Controller
                name="author"
                control={control}
                render={({ field }) => (
                    <ProfileSelectWithSearch
                        label="Автор"
                        value={field.value}
                        onChange={field.onChange}
                        searchProfiles={searchProfiles}
                        disabled={isSubmitting}
                    />
                )}
            />
            <Controller
                name="background"
                control={control}
                render={({ field: { value, onChange } }) => (
                    <MangaBackground value={value} onChange={onChange} />
                )}
            />
            {promoFields.map(name => {
                const Input = promoInputs[name]

                return (
                    <Controller
                        key={name}
                        name={name}
                        control={control}
                        render={({ field: { value, onChange } }) => (
                            <Input value={value} onChange={onChange} />
                        )}
                    />
                )
            })}
        </Stack>
    )
}
