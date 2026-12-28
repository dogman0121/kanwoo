import { createEntityAdapter } from "@reduxjs/toolkit";
import { CommentsBlock, getCommentsBlockId } from "./state";

export function makeEntityAdapter() {
    const entityAdapter = createEntityAdapter({
        selectId: (commentBlock: CommentsBlock) => getCommentsBlockId(commentBlock)
    })

    return entityAdapter
}
