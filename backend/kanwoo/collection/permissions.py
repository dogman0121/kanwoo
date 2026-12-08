from kanwoo.entities import Privacy
from kanwoo.profile.models import Profile
from kanwoo.profile.entity import AnonymousProfile
from kanwoo.collection.models import Collection


class CollectionPolicy:

    @staticmethod
    def can_view(actor: AnonymousProfile | Profile, collection: Collection, by_link: bool = False):
        if collection.creator_id == actor.id: return True
        if collection.privacy_id == Privacy.PUBLIC: return True
        if collection.privacy_id == Privacy.BY_LINK and by_link: return True

        return False

    @staticmethod
    def can_update(actor: AnonymousProfile | Profile, collection) -> bool:
        if isinstance(actor, AnonymousProfile):
            return False
        
        return collection.creator_id == actor.id

    @staticmethod
    def can_delete(actor: AnonymousProfile | Profile, collection) -> bool:
        if isinstance(actor, AnonymousProfile):
            return False
        
        return collection.creator_id == actor.id
    
    @staticmethod
    def can_add_manga(actor: AnonymousProfile | Profile, collection) -> bool:
        if isinstance(actor, AnonymousProfile):
            return False
        
        return collection.creator_id == actor.id
    
    @staticmethod
    def can_remove_manga(actor: AnonymousProfile | Profile, collection) -> bool:
        if isinstance(actor, AnonymousProfile):
            return False
        
        return collection.creator_id == actor.id