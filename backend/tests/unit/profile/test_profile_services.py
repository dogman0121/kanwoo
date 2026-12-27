from types import SimpleNamespace
from unittest.mock import MagicMock, Mock

import pytest

from kanwoo.exceptions import ApiForbidden
from kanwoo.profile.exceptions import ProfileNotFoundException
from kanwoo.profile.permissions import ProfileAuthPolicy
from kanwoo.profile.services import ProfileAuthService, ProfileCRUDService, ProfilePublicService
from kanwoo.profile.services import ProfileCachedService, ProfileAuthCachedService
from kanwoo.profile.dto import CreateProfileDTO
from sqlalchemy.exc import IntegrityError


@pytest.fixture
def repo():
    return Mock()


@pytest.fixture
def auth_service(repo):
    return ProfileAuthService(repo, ProfileAuthPolicy(), Mock(spec=ProfileCRUDService), Mock(spec=ProfileAuthCachedService))


@pytest.fixture
def crud_service(repo):
    return ProfileCRUDService(repo, MagicMock(), Mock())


@pytest.mark.parametrize("method", ["user_create_profile", "system_create_profile"])
def test_auth_creation_returns_profile_from_crud_service(auth_service, method):
    dto = CreateProfileDTO(name="Reader", slug="reader", about=None, avatar=None, creator_id=None, owner_id=1)
    args = (SimpleNamespace(id=1), dto) if method == "user_create_profile" else (dto,)

    profile = getattr(auth_service, method)(*args)

    assert profile is auth_service.profile_crud_service.create.return_value
    auth_service.profile_crud_service.create.assert_called_once_with(dto)


def test_auth_creation_rejects_another_owner_before_calling_crud_service(auth_service):
    dto = CreateProfileDTO(name="Reader", slug="reader", about=None, avatar=None, creator_id=None, owner_id=2)

    with pytest.raises(ValueError, match="User must be creator"):
        auth_service.user_create_profile(SimpleNamespace(id=1), dto)

    auth_service.profile_crud_service.create.assert_not_called()


def test_select_owned_profile(auth_service, repo):
    user = SimpleNamespace(id=1)
    profile = SimpleNamespace(id=10, owner_id=1)
    auth_service.profile_auth_cached_service.get.return_value = profile

    assert auth_service.select_profile(user, 10) is profile
    auth_service.profile_auth_cached_service.get.assert_called_once_with(10)


def test_cannot_select_another_users_profile(auth_service, repo):
    auth_service.profile_auth_cached_service.get.return_value = SimpleNamespace(id=10, owner_id=2)

    with pytest.raises(ApiForbidden):
        auth_service.select_profile(SimpleNamespace(id=1), 10)


def test_select_missing_profile(auth_service, repo):
    auth_service.profile_auth_cached_service.get.side_effect = ProfileNotFoundException

    with pytest.raises(ProfileNotFoundException):
        auth_service.select_profile(SimpleNamespace(id=1), 999)


@pytest.mark.parametrize("exists", [False, True])
def test_slug_availability_includes_system_profiles(auth_service, repo, exists):
    repo.system_get_profile_by_slug.return_value = object() if exists else None

    assert auth_service.is_slug_available("test") is (not exists)
    repo.system_get_profile_by_slug.assert_called_once_with("test")


@pytest.mark.parametrize("lookup,value", [("id", 10), ("slug", "test")])
def test_public_profile_lookup(repo, lookup, value):
    cached = Mock(spec=ProfileCachedService)
    service = ProfilePublicService(repo, cached)
    repo.user_get_profile_by_slug.return_value.id = 10
    profile = cached.get.return_value

    assert getattr(service, f"get_profile_by_{lookup}")(value) is profile
    cached.get.assert_called_once_with(10)
    if lookup == "slug":
        repo.user_get_profile_by_slug.assert_called_once_with(value)


@pytest.mark.parametrize("lookup,value", [("id", 999), ("slug", "missing")])
def test_public_profile_lookup_raises_not_found(repo, lookup, value):
    cached = Mock(spec=ProfileCachedService)
    cached.get.side_effect = ProfileNotFoundException
    service = ProfilePublicService(repo, cached)
    repo.user_get_profile_by_slug.return_value = None

    with pytest.raises(ProfileNotFoundException):
        getattr(service, f"get_profile_by_{lookup}")(value)


@pytest.mark.parametrize("name,slug", [("Иван Петров", "ivan-petrov"), ("  Reader  ", "reader"), ("!!!", "profile")])
def test_slug_is_generated_from_profile_name(crud_service, repo, name, slug):
    repo.system_get_profile_by_slug.return_value = None
    assert crud_service._get_slug(name) == slug


def test_slug_suffix_is_regenerated_when_uuid_prefix_is_taken(crud_service, repo, monkeypatch):
    from kanwoo.profile.services import UUIDGenerator
    uuids = iter(["abcd-uuid", "1234-uuid"])
    monkeypatch.setattr(UUIDGenerator, "generate_uuid_v4", lambda: next(uuids))
    repo.system_get_profile_by_slug.side_effect = [object(), object(), None]
    assert crud_service._get_slug("Иван Петров") == "ivan-petrov-1234"
    assert [call.args[0] for call in repo.system_get_profile_by_slug.call_args_list] == [
        "ivan-petrov", "ivan-petrov-abcd", "ivan-petrov-1234",
    ]


def test_creation_retries_concurrent_slug_conflict_without_rolling_back_account(crud_service, repo, monkeypatch):
    from kanwoo.profile.services import UUIDGenerator
    monkeypatch.setattr(UUIDGenerator, "generate_uuid_v4", lambda: "abcd-uuid")
    repo.db_session = MagicMock()
    repo.system_get_profile_by_slug.side_effect = [None, object(), object(), None]
    crud_service.db_transaction.flush.side_effect = [IntegrityError("insert", {}, Exception("unique")), None]
    dto = CreateProfileDTO(name="Иван Петров", slug="Иван Петров", about=None, avatar=None, creator_id=None, owner_id=1)
    profile = crud_service.create(dto)
    assert profile.name == dto.name
    assert profile.slug == "ivan-petrov-abcd"
    assert repo.create_profile.call_count == 2
    assert repo.db_session.begin_nested.call_count == 2
    crud_service.db_transaction.__exit__.assert_called_once_with(None, None, None)


def test_creation_does_not_retry_unrelated_integrity_errors(crud_service, repo):
    repo.db_session = MagicMock()
    repo.system_get_profile_by_slug.return_value = None
    error = IntegrityError("insert", {}, Exception("foreign key"))
    crud_service.db_transaction.flush.side_effect = error
    dto = CreateProfileDTO(name="Reader", slug="Reader", about=None, avatar=None, creator_id=None, owner_id=1)
    with pytest.raises(IntegrityError) as raised:
        crud_service.create(dto)
    assert raised.value is error
    assert repo.create_profile.call_count == 1
