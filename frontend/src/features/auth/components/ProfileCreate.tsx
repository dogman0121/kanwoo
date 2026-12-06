import { Controller, useForm } from "react-hook-form"
import Header from "./ui/Header"
import FormContainer from "./ui/FormContainer"
import useSlugValidator from "@/features/profile/hooks/use-slug-validator.hook"
import Input from "./ui/Input"
import { Button, IconButton } from "@mui/material"
import { useAppDispatch } from "@/lib/state/hooks"
import { createProfile, setSection } from "@/features/auth/states/auth/slice"
import ArrowBackRoundedIcon from "@mui/icons-material/ArrowBackRounded"
import { AuthSection } from "@/features/auth/types"
import SlugInput from "@/features/profile/components/SlugInput"


interface CreateProfileForm {
    slug: string,
    name: string
}

export function ProfileCreate() {
    const dispatch = useAppDispatch()

    const {control, handleSubmit} = useForm<CreateProfileForm>({
        mode: "onChange",
        defaultValues: {
            slug: "",
            name: ""
        }
    })
    
    const onSubmit = (data: CreateProfileForm) => {
        dispatch(createProfile({
            slug: data.slug,
            name: data.name
        }))
    }

    const {validate, validating} = useSlugValidator()

    return (
        <form onSubmit={handleSubmit(onSubmit)} id="create-profile">
            <Header 
                label="Создание профиля" 
                startAdornment={
                    <IconButton onClick={() => dispatch(setSection(AuthSection.CHOOSE_PROFILE))}>
                        <ArrowBackRoundedIcon />
                    </IconButton>
                }
                />
            <FormContainer>
                <Controller 
                    control={control}
                    name="slug"
                    rules={{
                        required: "Имя пользователя не должно быть пустым",
                        maxLength: {
                            value: 32,
                            message: "Максимум 32 символа"
                        },
                        pattern: {
                            value: /^[a-z0-9_]+$/,
                            message: "Используйте строчные латинские буквы, цифры и _"
                        },
                        validate: async (value: string) => {
                            const available = await validate(value)

                            return available || "Не удалось подтвердить доступность тега"
                        }
                    }}
                    render={({field, fieldState}) => (
                        <SlugInput 
                            label="Тег профиля"
                            type="text"
                            slugChecking={validating}
                            defaultValue={""}
                            error={!!fieldState.error}
                            helperText={fieldState.error?.message}
                            {...field}
                        />
                    )}
                />
                <Controller 
                    control={control}
                    name="name"
                    rules={{
                        required: "Введите отображаемое имя"
                    }}
                    render={({field, fieldState}) => (
                        <Input
                            label="Отображаемое имя"
                            variant="outlined"
                            fullWidth
                            error={!!fieldState.error}
                            helperText={fieldState.error?.message}
                            {...field}
                        />
                    )} 
                />
            </FormContainer>
            <Button
                fullWidth
                variant="contained"
                type="submit"
                form="create-profile"
                sx={{
                    mt: 4
                }}
            >
                Создать
            </Button>
        </form>
    )
}
