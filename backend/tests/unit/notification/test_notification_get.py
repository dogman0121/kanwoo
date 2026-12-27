from datetime import datetime, timezone
from types import SimpleNamespace
from unittest.mock import Mock

from kanwoo.comment.services import CommentBatchLoader
from kanwoo.containers import AppContainer
from kanwoo.notification.dto import (
    CommentRepliedNotificationDetail,
    NotificationDTO,
    ProfileSubscribedNotificationDetail,
)
from kanwoo.notification.entity import NotificationTypeEnum
from kanwoo.notification.schemas import NotificationSchema
from kanwoo.notification.services import NotificationService
from kanwoo.profile.services import ProfileBatchLoader


def make_notification(id_, type_id=NotificationTypeEnum.COMMENT_REPLIED, **detail):
    return SimpleNamespace(
        id=id_, type_id=type_id.value, detail=detail,
        created_at=datetime.now(timezone.utc), read_at=None,
    )


def test_get_loads_replies_once_and_builds_detail_dtos_without_changing_json():
    repo = Mock()
    loader = Mock()
    service = NotificationService(repo, Mock(), Mock(), loader, subscription_window_hours=24)
    actor = SimpleNamespace(id=1)
    items = [make_notification(1, reply_id=4), make_notification(2, reply_id=4),
             make_notification(3, reply_id=9)]
    reply = SimpleNamespace(id=4, text='Reply', creator_id=8)
    repo.get_profile_notifications.return_value = (items, 50)
    loader.load.return_value = {4: reply}

    result, total_count = service.get(actor, page=2, per_page=3)

    repo.get_profile_notifications.assert_called_once_with(actor, 2, 3)
    loader.load.assert_called_once_with([4, 4, 9])
    assert total_count == 50
    assert all(isinstance(item, NotificationDTO) for item in result)
    assert isinstance(result[0].detail, CommentRepliedNotificationDetail)
    assert result[0].detail.reply is reply
    assert result[1].detail.reply is reply
    assert result[2].detail.reply is None
    assert items[0].detail == {'reply_id': 4}

    dumped = NotificationSchema(many=True).dump(result)
    assert dumped[0]['detail'] == {'reply': {'id': 4, 'text': 'Reply', 'creator_id': 8}}
    assert dumped[2]['detail'] == {'reply': None}
    assert dumped[0]['type_id'] == NotificationTypeEnum.COMMENT_REPLIED.value


def test_get_preserves_details_for_types_not_yet_resolved():
    repo = Mock()
    loader = Mock()
    service = NotificationService(repo, Mock(), Mock(), loader, subscription_window_hours=24)
    repo.get_profile_notifications.return_value = (
        [make_notification(1, NotificationTypeEnum.MANGA_MODERATED, moderation_status_id=2)], 1,
    )
    loader.load.return_value = {}

    result, total_count = service.get(SimpleNamespace(id=1))

    assert total_count == 1
    assert NotificationSchema().dump(result[0])['detail'] == {'moderation_status_id': 2}


def test_get_empty_page_preserves_total_count():
    repo = Mock()
    loader = Mock()
    service = NotificationService(repo, Mock(), Mock(), loader, subscription_window_hours=24)
    repo.get_profile_notifications.return_value = ([], 50)
    assert service.get(SimpleNamespace(id=1), page=10) == ([], 50)


def test_comment_batch_loader_deduplicates_ids_and_returns_map():
    repo = Mock()
    comment = SimpleNamespace(id=4)
    repo.get_comments_by_ids.return_value = [comment]
    assert CommentBatchLoader(repo).load([4, 4, 9]) == {4: comment}
    repo.get_comments_by_ids.assert_called_once_with({4, 9})


def test_comment_batch_loader_does_not_query_for_empty_ids():
    repo = Mock()
    assert CommentBatchLoader(repo).load([]) == {}
    repo.get_comments_by_ids.assert_not_called()


def test_container_supplies_comment_batch_loader_to_notification_service():
    container = AppContainer(db_session=Mock())
    service = container.notification_container.notification_service()
    assert isinstance(service.comment_batch_loader, CommentBatchLoader)
    assert service.comment_batch_loader.comment_repo is container.comment_container.comment_repo()


def test_get_resolves_subscribers_and_replies_in_batches_without_changing_stored_details():
    repo, comments, profiles = Mock(), Mock(), Mock()
    service = NotificationService(
        repo, Mock(), Mock(), comments, subscription_window_hours=24,
        profile_batch_loader=profiles,
    )
    items = [
        make_notification(1, NotificationTypeEnum.PROFILE_SUBSCRIBED, subscriber_id=8),
        make_notification(2, reply_id=4),
        make_notification(3, NotificationTypeEnum.PROFILE_SUBSCRIBED, subscriber_id=8),
        make_notification(4, NotificationTypeEnum.PROFILE_SUBSCRIBED, subscriber_id=9),
    ]
    subscriber = SimpleNamespace(id=8, slug='reader', name='Reader', avatar=None, owner_id=99)
    reply = SimpleNamespace(id=4, text='Reply', creator_id=8)
    repo.get_profile_notifications.return_value = (items, 40)
    comments.load.return_value = {4: reply}
    profiles.load.return_value = {8: subscriber}

    result, total_count = service.get(SimpleNamespace(id=1), page=2, per_page=4)

    assert total_count == 40
    comments.load.assert_called_once_with([4])
    profiles.load.assert_called_once_with([8, 8, 9])
    assert isinstance(result[0].detail, ProfileSubscribedNotificationDetail)
    assert result[0].detail.subscriber is subscriber
    assert result[2].detail.subscriber is subscriber
    assert result[3].detail.subscriber is None
    dumped = NotificationSchema(many=True).dump(result)
    assert dumped[0]['detail'] == {
        'subscriber': {'id': 8, 'slug': 'reader', 'name': 'Reader', 'avatar': None},
    }
    assert dumped[1]['detail'] == {'reply': {'id': 4, 'text': 'Reply', 'creator_id': 8}}
    assert dumped[3]['detail'] == {'subscriber': None}
    assert items[0].detail == {'subscriber_id': 8}


def test_profile_batch_loader_deduplicates_ids_and_returns_map():
    repo = Mock()
    from kanwoo.profile.models import Profile
    from kanwoo.profile.services import to_profile_entity
    profile = Profile(id=8, slug="reader", name="Reader")
    repo.get_profiles_by_ids.return_value = [profile]
    assert ProfileBatchLoader(repo).load([8, 8, 9]) == {8: to_profile_entity(profile)}
    repo.get_profiles_by_ids.assert_called_once_with({8, 9})


def test_profile_batch_loader_does_not_query_for_empty_ids():
    repo = Mock()
    assert ProfileBatchLoader(repo).load([]) == {}
    repo.get_profiles_by_ids.assert_not_called()


def test_container_supplies_profile_batch_loader_to_notification_service():
    container = AppContainer(db_session=Mock())
    service = container.notification_container.notification_service()
    assert isinstance(service.profile_batch_loader, ProfileBatchLoader)
    assert service.profile_batch_loader.profile_repo is container.profile_container.profile_repo()
