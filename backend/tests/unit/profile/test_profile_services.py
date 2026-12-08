from types import SimpleNamespace
from unittest.mock import MagicMock, Mock

import pytest

from kanwoo.exceptions import ApiForbidden
from kanwoo.profile.exceptions import ProfileNotFoundException
from kanwoo.profile.permissions import ProfileAuthPolicy
from kanwoo.profile.services import ProfileAuthService, ProfilePublicService


@pytest.fixture
def repo():
    return Mock()


@pytest.fixture
def auth_service(repo):
    return ProfileAuthService(repo, ProfileAuthPolicy(), MagicMock(), Mock())


def test_select_owned_profile(auth_service, repo):
    user = SimpleNamespace(id=1)
    profile = SimpleNamespace(id=10, owner_id=1)
    repo.user_get_profile_by_id.return_value = profile

    assert auth_service.select_profile(user, 10) is profile
    repo.user_get_profile_by_id.assert_called_once_with(10)


def test_cannot_select_another_users_profile(auth_service, repo):
    repo.user_get_profile_by_id.return_value = SimpleNamespace(id=10, owner_id=2)

    with pytest.raises(ApiForbidden):
        auth_service.select_profile(SimpleNamespace(id=1), 10)


def test_select_missing_profile(auth_service, repo):
    repo.user_get_profile_by_id.return_value = None

    with pytest.raises(ProfileNotFoundException):
        auth_service.select_profile(SimpleNamespace(id=1), 999)


@pytest.mark.parametrize("exists", [False, True])
def test_slug_availability_includes_system_profiles(auth_service, repo, exists):
    repo.system_get_profile_by_slug.return_value = object() if exists else None

    assert auth_service.is_slug_available("test") is (not exists)
    repo.system_get_profile_by_slug.assert_called_once_with("test")


@pytest.mark.parametrize("lookup,value", [("id", 10), ("slug", "test")])
def test_public_profile_lookup(repo, lookup, value):
    service = ProfilePublicService(repo)
    method = repo.get_profile_by_id if lookup == "id" else repo.user_get_profile_by_slug
    profile = method.return_value

    assert getattr(service, f"get_profile_by_{lookup}")(value) is profile
    method.assert_called_once_with(value)


@pytest.mark.parametrize("lookup,value", [("id", 999), ("slug", "missing")])
def test_public_profile_lookup_raises_not_found(repo, lookup, value):
    service = ProfilePublicService(repo)
    method = repo.get_profile_by_id if lookup == "id" else repo.user_get_profile_by_slug
    method.return_value = None

    with pytest.raises(ProfileNotFoundException):
        getattr(service, f"get_profile_by_{lookup}")(value)
