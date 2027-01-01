from dependency_injector.wiring import inject, Provide
from flask import request

from kanwoo import AppContainer
from kanwoo.utils import respond
from kanwoo.middleware import pagination
from kanwoo.chapter.services.chapter_public import ChapterPublicService
from kanwoo.manga.services import MangaPublicService
from kanwoo.profile.middleware import profile_required
from kanwoo.comment.services import CommentService
from kanwoo.comment.schemas import GetCommentSchema, GetCommentContextSchema
from kanwoo.post.services import PostPublicService
from kanwoo.exceptions import ApiBadRequest

@profile_required(optional=True)
@pagination
@inject
def get_comments_list_handler(
    current_profile,
    chapter_public_service: ChapterPublicService = Provide[AppContainer.chapter_container.chapter_public_service],
    comment_service: CommentService = Provide[AppContainer.comment_container.comment_service],
    manga_public_service: MangaPublicService = Provide[AppContainer.manga_container.manga_public_service],
    post_service: PostPublicService = Provide[AppContainer.post_container.post_public_service],
    cursor = None,
    limit = 10
):
    comments = []
    if "manga_id" in request.args:
        manga = manga_public_service.get_manga_by_slug_for_actor(current_profile, request.args.get("manga_id"))

        comments, new_cursor, has_more = comment_service.user_get_manga_comments(current_profile, manga, cursor=cursor, limit=limit)
    elif "chapter_id" in request.args:
        chapter = chapter_public_service.get_chapter_by_id_for_actor(current_profile, request.args.get("chapter_id", type=int))

        comments, new_cursor, has_more = comment_service.user_get_chapter_comments(current_profile, chapter, cursor=cursor, limit=limit)
    elif "post_id" in request.args:
        post = post_service.get_post(current_profile, request.args.get("post_id", type=int))
        comments, new_cursor, has_more = comment_service.user_get_post_comments(current_profile, post, cursor, limit)
    else:
        raise ApiBadRequest({"message": ["manga_id, chapter_id or post_id is required."]})

    comments_contexts = [comment_service.user_get_comment_context(current_profile, c) for c in comments]

    return respond(
        data=GetCommentSchema().dump(comments, many=True),
        context=GetCommentContextSchema().dump(comments_contexts, many=True),
        cursor=new_cursor,
        has_more=has_more
    )
