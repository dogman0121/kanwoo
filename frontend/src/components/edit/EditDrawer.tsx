import { Drawer, DrawerProps, IconButton, styled, type Breakpoint } from "@mui/material";
import { Children } from "react";
import ChevronLeftIcon from '@mui/icons-material/ChevronLeft';
type EditDrawerProps = DrawerProps & {
    drawerWidth?: number | Partial<Record<Breakpoint, number>>
    hideCloseButton?: boolean
}


const DrawerHeader = styled('div')(({ theme }) => ({
    display: 'flex',
    alignItems: 'center',
    padding: theme.spacing(0, 1),
    // necessary for content to be below app bar
    ...theme.mixins.toolbar,
    justifyContent: 'flex-end',
}));

export default function EditDrawer({ children, onClose, open, variant = "permanent", drawerWidth = 280, hideCloseButton = false, ...props }: EditDrawerProps) {
    const handleDrawerClose = () => {
        onClose?.({}, "escapeKeyDown")
    }

    return (
        <Drawer
            elevation={0}
            open={open}
            onClose={onClose}
            variant={variant}
            anchor="left"
            sx={{
                width: variant === "temporary" ? undefined : drawerWidth,
                flexShrink: 0,
                '& .MuiDrawer-paper': { 
                    width: drawerWidth, 
                    maxWidth: "100vw",
                    boxSizing: 'border-box',
                    bgcolor: "background.default",
                },
            }}
            {...props}
        >
            <DrawerHeader>
                {!hideCloseButton && (
                    <IconButton aria-label="Закрыть панель" onClick={handleDrawerClose}>
                        <ChevronLeftIcon />
                    </IconButton>
                )}
            </DrawerHeader>
            {Children.map(children, c => c)}
        </Drawer>
    )
}
