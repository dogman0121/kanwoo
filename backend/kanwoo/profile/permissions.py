from .entities import ProfileEntity, ProfileAuthEntity

from kanwoo.user.entities import UserEntity
from kanwoo.permissions import Role

class ProfileAuthPolicy:
    
    def can_use(self, user: UserEntity, profile: ProfileAuthEntity):
        if user and user.id == profile.owner_id:
            return True
        return False


class ProfilePolicy:

    def can_view_manga(self, current_profile: ProfileAuthEntity, profile: ProfileEntity):
        return True

    def can_delete(self, current_profile: ProfileAuthEntity, profile: ProfileEntity):
        return current_profile.id == profile.id
    
    def can_edit(self, current_profile, profile: ProfileEntity):
        if current_profile.role >= Role.ADMIN:
            return True
        if current_profile and current_profile.id == profile.id:
            return True
        
        return False
