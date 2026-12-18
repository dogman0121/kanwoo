import EditInputCaption from "@/components/edit/Caption"
import { Checkbox, FormControlLabel, Typography } from "@mui/material"
import { useController, useFormContext } from "react-hook-form"
import type { Preferences } from "../../states/settings"

type Props = { name: Exclude<keyof Preferences, "profile_id">, label: string, description: string }

export default function NotificationCheckboxInput({ name, label, description }: Props) {
    const { control } = useFormContext<Preferences>()
    const { field } = useController({ control, name })
    return (
        <FormControlLabel sx={{ m: 0, py: 1, alignItems: "flex-start", gap: 1 }}
            control={<Checkbox {...field} checked={field.value} />}
            label={<>
                <Typography component="span" sx={{ display: "block", fontWeight: 600 }}>{label}</Typography>
                <EditInputCaption>{description}</EditInputCaption>
            </>} />
    )
}
