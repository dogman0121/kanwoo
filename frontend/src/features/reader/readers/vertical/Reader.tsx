import ReaderVariant from "../../interfaces/reader";
import Reader from "../Reader";
import VerticalProgressBar from "./components/ProgressBar";
import VerticalScreen from "./components/Screen";

export default function VerticalReader({
    onChapterReadingFinished,
    onLoadNextChapter,
    onProgressChanged
}: ReaderVariant) {
    return (
        <Reader 
            progressBar={<VerticalProgressBar />}
            screen={
                <VerticalScreen 
                    onProgressChanged={onProgressChanged}
                    onChapterReadingFinished={onChapterReadingFinished}
                    onLoadNextChapter={onLoadNextChapter}
                />
            }
        />
    )
}