"use client"

import { Box, Button, IconButton } from "@mui/material"
import ClearRoundedIcon from '@mui/icons-material/ClearRounded';
import DragIndicatorRoundedIcon from '@mui/icons-material/DragIndicatorRounded';
import AddRoundedIcon from '@mui/icons-material/AddRounded';

import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
  TouchSensor,
} from '@dnd-kit/core';
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useId, useRef, useState } from "react";
import type { ProfileLink } from "@/types/profile"
import EditInputLabel from "@/components/edit/Label";
import EditInputCaption from "@/components/edit/Caption";
import EditInput from "@/components/edit/Input";


function isValidUrl(value: string) {
    try {
        new URL(value)
        return true
    } catch {
        return false
    }
}

function SortableLink({
    validateUrl,
    link,
    index,
    onRemove,
    onChangeName,
    onChangeLink
}: {
    validateUrl: (url: string) => boolean;
    link: ProfileLink & { id: string | number };
    index: number;
    onRemove: (index: number) => void;
    onChangeName: (index: number, value: string) => void;
    onChangeLink: (index: number, value: string) => void;
}) {
    const {
        attributes,
        listeners,
        setNodeRef,
        transform,
        isDragging,
    } = useSortable({
        id: link.id,
    });

    const style = {
        transform: CSS.Transform.toString(transform),
        opacity: isDragging ? 0.5 : 1,
    };
    const [closeOpen, setCloseOpen] = useState(false);

    const [nameTouched, setNameTouched] = useState(false)
    const [linkTouched, setLinkTouched] = useState(false)

    const linkErrorShown = linkTouched && !validateUrl(link.link)
    const nameErrorShown = nameTouched && !link.name.trim()

    return (
        <Box
            ref={setNodeRef}
            style={style}
            onMouseEnter={() => setCloseOpen(true)}
            onMouseLeave={() => setCloseOpen(false)}
            sx={{
                mt: "10px",
                display: "flex",
                flexDirection: "row",
                columnGap: 2,
                alignItems: "center",

                maxWidth: "900px"
            }}
        >
            <Box {...attributes} {...listeners} aria-label={`Переместить ссылку ${index + 1}`} sx={{ touchAction: 'none' }}>
                <DragIndicatorRoundedIcon
                sx={{
                    cursor: isDragging ? "grabbing" : "grab",
                }}
                />
            </Box>
            <Box
                sx={{
                    flexGrow: 1,
                    minWidth: 0,

                    display: "flex",
                    flexDirection: { xs: "column", sm: "row" },
                    gap: 2
                }}
            >
                <EditInput
                    inputProps={{
                        placeholder: "Название ссылки",
                        slotProps: { htmlInput: { "aria-label": "Название" } },
                        value: link.name,
                        onFocus: () => setNameTouched(true),
                        onChange: (e) => {
                            setNameTouched(true)
                            onChangeName(index, e.target.value)
                        },
                        error: nameErrorShown,
                        helperText: nameErrorShown && "Поле не должно быть пустым!"
                    }}
                    boxProps={{
                        sx: {
                            width: { xs: "100%", sm: "30%" }
                        }
                    }}
                />
                <EditInput
                    inputProps={{
                        placeholder: "Ссылка (URL)",
                        slotProps: { htmlInput: { "aria-label": "Адрес ссылки" } },
                        value: link.link,
                        type: "url",
                        onFocus: () => setLinkTouched(true),
                        onChange: (e) => {
                            setLinkTouched(true)
                            onChangeLink(index, e.target.value)
                        },
                        error: linkErrorShown,
                        helperText: linkErrorShown && "Ссылка не валидна"
                    }}
                    boxProps={{
                        sx: {
                            width: { xs: "100%", sm: "70%" }
                        }
                    }}
                />
            </Box>
            <IconButton
                sx={{
                    opacity: closeOpen ? 1 : 0,
                    "&:focus-visible, &:hover": { opacity: 1 },
                    "@media (hover: none)": { opacity: 1 }
                }}
                aria-label={`Удалить ссылку ${index + 1}`}
                onClick={() => onRemove(index)}
            >
                <ClearRoundedIcon />
            </IconButton>
        </Box>
    );
}

export default function ProfileLinksInput({
    validateUrl = isValidUrl,
    value,
    onChange
}: {
    validateUrl?: (url: string) => boolean;
    value: ProfileLink[];
    onChange: (links: ProfileLink[]) => void;
}) {
    const formId = useId()
    const nextLinkId = useRef(0)
    const sensors = useSensors(
        useSensor(PointerSensor),
        useSensor(TouchSensor),
        useSensor(KeyboardSensor, {
            coordinateGetter: sortableKeyboardCoordinates,
        })
    );

    const handleAddLink = () => {
        const id = `${formId}-${nextLinkId.current++}`
        onChange([...value, { id, name: "", link: "" }])
    }

    const handleRemoveLink = (index: number) => {
        const v = [...value];
        v.splice(index, 1);
        onChange(v);
    }

    const handleChangeName = (index: number, newName: string) => {
        const v = [...value];
        v[index] = { ...v[index], name: newName };
        onChange(v);
    }

    const handleChangeLink = (index: number, newLink: string) => {
        const v = [...value];
        v[index] = { ...v[index], link: newLink };
        onChange(v);
    }

    const handleDragEnd = (event: DragEndEvent) => {
        const { active, over } = event;

        if (!over || active.id === over.id) return
        const from = itemsWithIds.findIndex(item => item.id === active.id)
        const to = itemsWithIds.findIndex(item => item.id === over.id)
        if (from !== -1 && to !== -1) onChange(arrayMove(value, from, to))
    }

    // Ensure each item has an ID for dnd-kit
    const itemsWithIds = value.map((item, index) => ({
        ...item,
        id: item.id ?? `link-${index}`
    }));

    return (
        <Box>
            <EditInputLabel>
                Ссылки
            </EditInputLabel>
            <EditInputCaption>
                Ссылками могут быть соцсети или иные ресурсы. Будут видны в описании профиля.
            </EditInputCaption>

            <DndContext
                sensors={sensors}
                collisionDetection={closestCenter}
                onDragEnd={handleDragEnd}
            >
                <SortableContext
                    items={itemsWithIds.map(item => item.id)}
                    strategy={verticalListSortingStrategy}
                >
                    {itemsWithIds.map((link, index) => (
                        <SortableLink
                            key={link.id}
                            link={link}
                            index={index}
                            validateUrl={validateUrl}
                            onRemove={handleRemoveLink}
                            onChangeName={handleChangeName}
                            onChangeLink={handleChangeLink}
                        />
                    ))}
                </SortableContext>
            </DndContext>

            <Button
                variant="contained"
                onClick={handleAddLink}
                disabled={
                    value?.some(
                        (link) => link.link == "" || link.name == ""
                    )
                }
                sx={{
                    display: "flex",
                    mt: "10px"
                }}
                startIcon={
                    <AddRoundedIcon />
                }
            >
                Добавить
            </Button>
        </Box>
    );
}
