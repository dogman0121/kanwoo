import pytest


pytestmark = pytest.mark.skip(reason="Test implementation pending")


def test_create_collection(app, container, profile_id):
    # Загрузить профиль и подготовить CollectionCreateDTO с именем и уровнем приватности.
    # Подменить CollectionRepository и вызвать user_create_collection.
    # Проверить имя и переданный уровень приватности в результате, а также вызов репозитория.
    pass
