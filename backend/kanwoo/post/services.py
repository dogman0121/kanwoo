from .dto import PostCreateDTO
from .exceptions import PostActionNotAllowed, PostNotFound
from .models import Post


class PostCRUDService:
    def __init__(self, post_repo, db_transaction):
        self.post_repo = post_repo
        self.db_transaction = db_transaction

    def create(self, creator_id, data: PostCreateDTO):
        with self.db_transaction:
            post = Post(text=data.text.strip(), creator_id=creator_id)
            self.post_repo.create(post)
            self.db_transaction.flush()
        return post

    def delete(self, post):
        with self.db_transaction:
            post.is_deleted = True


class PostPublicService:
    def __init__(self, post_repo, post_policy, post_crud_service, db_transaction):
        self.post_repo = post_repo
        self.post_policy = post_policy
        self.post_crud_service = post_crud_service
        self.db_transaction = db_transaction

    def get_post(self, actor, post_id):
        post = self.post_repo.get_post(post_id)
        if post is None:
            raise PostNotFound()
        return post

    def get_posts(self, actor, cursor=None, limit=10, creator_id=None):
        return self.post_repo.get_posts(cursor, limit, creator_id)

    def create(self, actor, data):
        if not self.post_policy.can_create(actor):
            raise PostActionNotAllowed()
        post = self.post_crud_service.create(actor.id, data)
        return self.get_post(actor, post.id)

    def delete(self, actor, post):
        if not self.post_policy.can_delete(actor, post):
            raise PostActionNotAllowed()
        self.post_crud_service.delete(post)

    def set_like(self, actor, post, liked):
        if not self.post_policy.can_create(actor):
            raise PostActionNotAllowed()
        with self.db_transaction:
            self.post_repo.set_like(post.id, actor.id, liked)
        return self.get_post(actor, post.id)

    def set_vote(self, actor, post, vote):
        if not self.post_policy.can_create(actor):
            raise PostActionNotAllowed()
        with self.db_transaction:
            current_vote = self.post_repo.get_post_vote(actor.id, post.id)
            self.post_repo.set_vote(post.id, actor.id, 0 if current_vote == vote else vote)
        return self.get_post(actor, post.id)


class PostContextService:
    def __init__(self, post_policy, post_repo):
        self.post_policy = post_policy
        self.post_repo = post_repo

    def get(self, actor, post):
        return self.get_many(actor, [post])[0]

    def get_many(self, actor, posts):
        profile_id = getattr(actor, "id", None)
        votes = {}
        if profile_id is not None and posts:
            votes = self.post_repo.get_post_votes(profile_id, [post.id for post in posts])
        return [
            {"vote": votes.get(post.id), "liked": votes.get(post.id) == 1,
             "can_delete": self.post_policy.can_delete(actor, post)}
            for post in posts
        ]
