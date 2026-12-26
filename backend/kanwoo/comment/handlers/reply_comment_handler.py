from dependency_injector.wiring import inject, Provide
from flask import request

from kanwoo import AppContainer, respond
from kanwoo.profile.middleware import profile_required
from kanwoo.comment.services import CommentPublicService, CommentReplyService, CommentService
from kanwoo.comment.schemas import CreateCommentSchema, GetCommentSchema, GetCommentContextSchema
from kanwoo.comment.dto import CreateCommentDTO

@profile_required()
@inject
def reply_comment_handler(
    current_profile,
    comment_id,
    comment_service: CommentService = Provide[AppContainer.comment_container.comment_service],
    comment_public_service: CommentPublicService = Provide[AppContainer.comment_container.comment_public_service],
    comment_reply_service: CommentReplyService = Provide[AppContainer.comment_container.comment_reply_service],
):
    comment = comment_public_service.get_comment_by_id(current_profile, comment_id)

    comment_create_schema = CreateCommentSchema().load(request.json)

    comment_create_dto = CreateCommentDTO(
        text = comment_create_schema.get("text"),
    )

    reply = comment_reply_service.reply(current_profile, comment, comment_create_dto)
    reply_context=  comment_service.user_get_comment_context(current_profile, reply)
    
    return respond(
        data=GetCommentSchema().dump(reply),
        context=GetCommentContextSchema().dump(reply_context)
    )
