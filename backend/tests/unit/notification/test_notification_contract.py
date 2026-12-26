from datetime import datetime, timezone
from functools import partial
from inspect import unwrap
from types import SimpleNamespace
from unittest.mock import Mock

from flask import Flask, g

from kanwoo.notification.entity import NotificationTypeEnum
from kanwoo.notification.handlers.get_notifications_handler import get_notifications_handler
from kanwoo.notification.services import NotificationService


def test_list_handler_returns_expanded_details_and_pagination_over_http():
    """Exercise the actual handler and serializer with an already resolved profile."""
    repo, comments, profiles = Mock(), Mock(), Mock()
    now = datetime(2026, 12, 26, tzinfo=timezone.utc)
    repo.get_profile_notifications.return_value = ([
        SimpleNamespace(id=1, type_id=NotificationTypeEnum.PROFILE_SUBSCRIBED,
                        detail={'subscriber_id': 8}, created_at=now, read_at=None),
        SimpleNamespace(id=2, type_id=NotificationTypeEnum.COMMENT_REPLIED,
                        detail={'reply_id': 4}, created_at=now, read_at=None),
        SimpleNamespace(id=3, type_id=NotificationTypeEnum.COMMENT_REPLIED,
                        detail={'reply_id': 5}, created_at=now, read_at=None),
    ], 30)
    profiles.load.return_value = {
        8: SimpleNamespace(id=8, slug='reader', name='Reader', avatar='https://cdn.test/avatar.png'),
    }
    comments.load.return_value = {4: SimpleNamespace(id=4, text='Reply', creator_id=8)}
    service = NotificationService(
        repo, Mock(), Mock(), comments, subscription_window_hours=24,
        profile_batch_loader=profiles,
    )
    app = Flask(__name__)
    actor = SimpleNamespace(id=7)

    @app.before_request
    def set_profile():
        g.current_profile = actor

    app.add_url_rule('/v1/notifications', view_func=partial(
        unwrap(get_notifications_handler), notification_service=service,
    ), endpoint='notifications')

    response = app.test_client().get('/v1/notifications?page=2&per_page=3')

    assert response.status_code == 200
    body = response.get_json()
    assert body['pagination'] == {'page': 2, 'per_page': 3, 'total_count': 30}
    assert body['data'][0]['type_id'] == 0
    assert body['data'][0]['detail'] == {
        'subscriber': {'id': 8, 'slug': 'reader', 'name': 'Reader',
                       'avatar': 'https://cdn.test/avatar.png'},
    }
    assert body['data'][1]['type_id'] == 2
    assert body['data'][1]['detail'] == {'reply': {'id': 4, 'text': 'Reply', 'creator_id': 8}}
    assert body['data'][2]['detail'] == {'reply': None}
    repo.get_profile_notifications.assert_called_once_with(actor, 2, 3)
