import ReaderVariant from "../../interfaces/reader";
import Reader from "../Reader";
import HorizontalProgressBar from "./components/ProgressBar";
import HorizontalScreen from "./components/Screen";

export default function HorizontalReader({
    onProgressChanged,
    onLoadNextChapter,
    onChapterReadingFinished
}: ReaderVariant) {
    return (
        <Reader 
            progressBar={<HorizontalProgressBar />}
            screen={
                <HorizontalScreen 
                    onProgressChanged={onProgressChanged}
                    onLoadNextChapter={onLoadNextChapter}
                    onChapterReadingFinished={onChapterReadingFinished}
                />
            }
        />
    )
}