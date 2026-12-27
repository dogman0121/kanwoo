from kanwoo.exceptions import ApiForbidden, ApiNotFound


class PostNotFound(ApiNotFound):
    error = "post_not_found"


class PostActionNotAllowed(ApiForbidden):
    error = "post_action_not_allowed"
