

class CommentPolicy:
    def can_create(self, actor):
        return actor is not None and actor.id is not None

    def can_delete(self, actor, comment):
        return self.can_create(actor) and actor.id == comment.creator_id
