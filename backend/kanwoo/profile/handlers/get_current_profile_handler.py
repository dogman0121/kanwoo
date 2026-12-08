from kanwoo.profile.middleware import profile_required
from kanwoo.profile.schemas import CurrentProfileSchema
from kanwoo.utils import respond


@profile_required()
def get_current_profile_handler(current_profile):
    return respond(data=CurrentProfileSchema().dump(current_profile))
