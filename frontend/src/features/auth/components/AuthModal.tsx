"use client"

import { Box, Modal } from "@mui/material";
import Auth from "./Auth";
import { useAppDispatch } from "@/lib/state/hooks";
import { useEffect } from "react";
import { initialize } from "../states/auth/slice";
import { useRouter } from "next/navigation";

export interface AuthModalProps {
    open: boolean,
    onClose: () => void
}

export default function AuthModal({open, onClose}: AuthModalProps) {
    const dispatch = useAppDispatch()
    const router = useRouter()
    const handleSuccess = () => {
        onClose()
        router.refresh()
    }

    useEffect(() => {
        if (open) {
            dispatch(initialize())
        }
    }, [open, dispatch])

    return (
        <Modal
            open={open}
            onClose={onClose}
        >
            <Box
                sx={{
                    position: 'absolute',
                    top: '50%',
                    left: '50%',
                    transform: 'translate(-50%, -50%)',
                    paddingTop: 4,
                    paddingBottom: 4,
                    paddingLeft: 2,
                    paddingRight: 2,
                    maxWidth: "100%",
                    maxHeight: "100dvh",
                    overflowY: "auto",
                    border: "none",
                    "&:focus": {
                        outline: "none"
                    }
                }}
            >
                <Auth
                    onLogin={handleSuccess}
                    onRegister={handleSuccess}
                />
            </Box>
        </Modal>
    )
}
