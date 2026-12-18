"use client"

import { ListItemButtonProps, styled } from "@mui/material";
import EditSectionsButton from "./EditSectionsButton";
import { useRouter } from "next/navigation";


export default function EditSectionsLinkButton({link, ...props}: ListItemButtonProps & {link: string}) {
    const router = useRouter()
    if (props.component) {
        const linkProps = { ...props, href: link }
        return <EditSectionsButton {...linkProps} />
    }
    return (
        <EditSectionsButton 
            onClick={() => router.push(link)} 
            {...props}
        />
    )
}
