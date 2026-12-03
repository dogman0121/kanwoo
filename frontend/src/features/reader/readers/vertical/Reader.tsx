import { useAppSelector } from "@/lib/state/hooks";
import type ReaderVariantProps from "../../interfaces/reader";
import { selectChapters } from "../../states/reader/selectors";
import ReaderComposer from "../ReaderComposer";
import VerticalProgressBar from "./components/ProgressBar";
import VerticalScreen from "./components/Screen";
import useVerticalScreenHandlers from "./hooks/useVerticalScreenHandlers";

export default function VerticalReader(props: ReaderVariantProps) {
    const chapters = useAppSelector(selectChapters)
    const screenHandlers = useVerticalScreenHandlers(chapters, props)

    return (
        <ReaderComposer
            progressBarDisabled={!props.pageNumbers}
            progressBar={<VerticalProgressBar />}
            screen={
                <VerticalScreen
                    chapters={chapters}
                    infinityChapter={props.infinityChapter}
                    autoScrollEnabled={props.autoScrollEnabled}
                    autoScrollRunning={props.autoScrollRunning}
                    autoScrollSpeed={props.autoScrollSpeed}
                    onAutoScrollEnd={props.onAutoScrollEnd}
                    {...screenHandlers}
                />
            }
        />
    )
}
