class PostPolicy:
    def can_create(self, actor):
        return getattr(actor, "id", None) is not None

    def can_delete(self, actor, post):
        return self.can_create(actor) and actor.id == post.creator_id
