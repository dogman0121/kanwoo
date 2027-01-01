from dependency_injector.wiring import inject, Provide
from flask import request

from kanwoo import AppContainer, respond
from kanwoo.exceptions import ApiBadRequest
from kanwoo.profile.middleware import profile_required
from kanwoo.chapter.services.chapter_public import ChapterPublicService
from kanwoo.manga.services import MangaPublicService
from kanwoo.comment.services import CommentPublicService, CommentService
from kanwoo.comment.schemas import CreateCommentSchema, GetCommentSchema, GetCommentContextSchema
from kanwoo.comment.dto import CreateCommentDTO
from kanwoo.post.services import PostPublicService

@profile_required()
@inject
def create_comment_handler(
    current_profile,
    chapter_public_service: ChapterPublicService = Provide[AppContainer.chapter_container.chapter_public_service],
    comment_service: CommentService = Provide[AppContainer.comment_container.comment_service],
    comment_public_service: CommentPublicService = Provide[AppContainer.comment_container.comment_public_service],
    manga_public_service: MangaPublicService = Provide[AppContainer.manga_container.manga_public_service],
    post_service: PostPublicService = Provide[AppContainer.post_container.post_public_service],
):

    comment_create_schema = CreateCommentSchema().load(request.json)

    comment_create_dto = CreateCommentDTO(
        text = comment_create_schema.get("text")
    )

    if "manga_id" in comment_create_schema:
        manga = manga_public_service.get_manga_by_slug_for_actor(current_profile, comment_create_schema.get("manga_id"))

        comment = comment_public_service.create_manga_comment(current_profile, manga, comment_create_dto)
    elif "chapter_id" in comment_create_schema:
        chapter = chapter_public_service.get_chapter_by_id_for_actor(current_profile, comment_create_schema.get("chapter_id"))

        comment = comment_public_service.create_chapter_comment(current_profile, chapter, comment_create_dto)
    elif "post_id" in comment_create_schema:
        post = post_service.get_post(current_profile, comment_create_schema["post_id"])
        comment = comment_public_service.create_post_comment(current_profile, post, comment_create_dto)
    else:
        raise ApiBadRequest({
            "message": ["manga_id, chapter_id or post_id is required."]
        })

    comment_context = comment_service.user_get_comment_context(current_profile, comment)

    return respond(
        data=GetCommentSchema().dump(comment),
        context=GetCommentContextSchema().dump(comment_context)
    )
