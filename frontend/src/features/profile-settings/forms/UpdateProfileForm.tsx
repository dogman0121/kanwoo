import { Stack } from "@mui/material"
import { escapeRegExp } from "lodash"
import { Controller, useController, type RegisterOptions, type UseFormReturn } from "react-hook-form"
import ProfileArtworkInput from "@/features/profile/forms/inputs/ProfileArtworkInput"
import ProfileNameInput from "@/features/profile/forms/inputs/ProfileNameInput"
import ProfileAboutInput from "@/features/profile/forms/inputs/ProfileAboutInput"
import ProfileLinksInput from "@/features/profile/forms/inputs/ProfileLinksInput"
import ProfileSlugInput from "@/features/profile/forms/inputs/ProfileSlugInput"
import useSlugValidator from "@/features/profile/hooks/use-slug-validator.hook"
import type { ProfileFields } from "../states/settings"

type Props = {
    methods: UseFormReturn<ProfileFields>
    onUpdate: (values: ProfileFields) => Promise<void>
}

const nameRules = {
    required: "Это поле не должно быть пустым",
    maxLength: {
        value: 32,
        message: "Не более 32 символов",
    },
    pattern: {
        value: /\S/,
        message: "Это поле не должно быть пустым",
    },
} satisfies RegisterOptions<ProfileFields, "name">

const reservedSlugs = new Set(["me", "check_slug"])

function isProfileLinkUrl(value: string) {
    try {
        const url = new URL(value)
        return ["http:", "https:"].includes(url.protocol) && url.hostname.includes(".")
    } catch {
        return false
    }
}

function validateProfileLinks(links: ProfileFields["links"]) {
    return links.every(({ name, link }) => name.trim().length > 0 && isProfileLinkUrl(link))
}

export default function UpdateProfileForm({ methods, onUpdate }: Props) {
    const { control, handleSubmit, formState: { isSubmitting, defaultValues } } = methods
    const { field: cover } = useController({ control, name: "cover" })
    const { field: avatar } = useController({ control, name: "avatar" })
    const initialSlug = defaultValues?.slug ?? ""
    const { validate, validating } = useSlugValidator(initialSlug)

    const slugRules = {
        required: "Укажите тег профиля",
        maxLength: {
            value: Math.max(32, initialSlug.length),
            message: "Не более 32 символов",
        },
        pattern: {
            // Существующие теги могут содержать дефис.
            value: new RegExp(`^(?:[a-z0-9_]{1,32}|${escapeRegExp(initialSlug)})$`),
            message: "Допустимы латинские буквы a–z, цифры и подчёркивание",
        },
        validate: {
            reserved: value => value === initialSlug || !reservedSlugs.has(value) || "Этот тег зарезервирован",
            available: async value => {
                if (value === initialSlug) return true

                const available = await validate(value)
                return available || "Тег занят или не удалось проверить его доступность"
            },
        },
    } satisfies RegisterOptions<ProfileFields, "slug">

    return (
        <form id="profile-settings" noValidate onSubmit={handleSubmit(onUpdate)}>
            <Stack
                component="fieldset"
                disabled={isSubmitting}
                spacing={4}
                sx={{
                    border: 0,
                    m: 0,
                    p: 0,
                    minWidth: 0
                }}
            >
                <ProfileArtworkInput cover={cover} avatar={avatar} />
                <Controller
                    control={control}
                    name="name"
                    rules={nameRules}
                    render={({ field: { ref, ...field }, fieldState: { error } }) => (
                        <ProfileNameInput
                            {...field}
                            inputRef={ref}
                            error={!!error}
                            helperText={error?.message}
                        />
                    )} />
                <Controller
                    control={control}
                    name="slug"
                    rules={slugRules}
                    render={({ field: { ref, ...field }, fieldState: { error } }) => (
                        <ProfileSlugInput
                            {...field}
                            inputRef={ref}
                            defaultValue={initialSlug}
                            slugChecking={validating}
                            error={!!error}
                            helperText={error?.message}
                        />
                    )} />
                <Controller
                    control={control}
                    name="about"
                    render={({ field: { ref, ...field } }) => (
                        <ProfileAboutInput
                            {...field}
                            inputRef={ref}
                            maxLength={2000}
                        />
                    )} />
                <Controller
                    control={control}
                    name="links"
                    rules={{ validate: validateProfileLinks }}
                    render={({ field }) => (
                        <ProfileLinksInput
                            value={field.value}
                            onChange={field.onChange}
                            validateUrl={isProfileLinkUrl}
                        />
                    )} />
            </Stack>
        </form>
    )
}
