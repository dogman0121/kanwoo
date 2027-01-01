import type { MangaShort } from "@/features/manga/types";
import { Breadcrumbs, styled, Typography } from "@mui/material";

const BreadCrumbsText = styled(Typography)({
    lineHeight: "1.2"
})

export default function Metadata({
    type,
    year,
    status
}: {
    type: MangaShort["type"],
    year: MangaShort["year"],
    status: MangaShort["status"]
}) {
    return (
        <Breadcrumbs>
            {type && <BreadCrumbsText sx={{lineHeight: "1.2"}}>{type.name}</BreadCrumbsText>}
            {year !== null && <BreadCrumbsText sx={{lineHeight: "1.2"}}>{year}</BreadCrumbsText>}
            {status && <BreadCrumbsText sx={{lineHeight: "1.2"}}>{status.name}</BreadCrumbsText>}
        </Breadcrumbs>
    )
}