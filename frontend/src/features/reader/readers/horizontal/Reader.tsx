import { useAppSelector } from "@/lib/state/hooks";
import type ReaderVariantProps from "../../interfaces/reader";
import { selectChapters } from "../../states/reader/selectors";
import ReaderComposer from "../ReaderComposer";
import HorizontalProgressBar from "./components/ProgressBar";
import HorizontalScreen from "./components/Screen";
import useHorizontalScreenHandlers from "./hooks/useHorizontalScreenHandlers";

export default function HorizontalReader(props: ReaderVariantProps) {
    const chapters = useAppSelector(selectChapters)
    const screenHandlers = useHorizontalScreenHandlers(chapters, props)

    return (
        <ReaderComposer
            progressBarDisabled={!props.pageNumbers}
            progressBar={<HorizontalProgressBar />}
            screen={
                <HorizontalScreen
                    chapters={chapters}
                    infinityChapter={props.infinityChapter}
                    autoScrollRunning={props.autoScrollRunning}
                    autoScrollSpeed={props.autoScrollSpeed}
                    onAutoScrollEnd={props.onAutoScrollEnd}
                    {...screenHandlers}
                />
            }
        />
    )
}
