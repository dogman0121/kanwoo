import Vibrant from "node-vibrant";
import { useEffect, useState } from "react";

export default function useMainColor(imageURL: string) {
    const [mainColor, setMainColor] = useState<number[] | null>(null);

    useEffect(() => {
        Vibrant.from(imageURL).getPalette().then((palette) => {
            setMainColor(palette.Vibrant?.rgb || null)
        });
    }, [imageURL])

    return {
        color: mainColor
    }
}