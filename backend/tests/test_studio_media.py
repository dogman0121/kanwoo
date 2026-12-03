import pytest


pytestmark = pytest.mark.skip(reason="Test implementation pending")


def test_studio_manga_media(app, authorized_client, csrf_access_token, privacy_id, local_media_storage):
    # Настроить LocalStorage во временном каталоге и добавить справочные записи для манги.
    # Создать мангу через multipart-запрос с постером и фоном. Проверить HTTP 200, жанры и четыре версии постера на диске.
    # Обновить мангу с переводом названия и вложенными действиями для файлов: сохранить постер, удалить фон, добавить промологотип.
    # Проверить HTTP 200, сохранение UUID постеров, пометку старого фона как удалённого, новый логотип и перевод.
    # Проверить, что в локальном каталоге манги шесть файлов.
    pass


def test_studio_profile_rejects_invalid_json(authorized_client, csrf_access_token):
    # Отправить PUT /v1/studio/profiles/test с multipart-полем data.
    # В отдельных запросах передать JSON-массив и оборванный JSON-объект.
    # В обоих случаях ожидать HTTP 400. Оборванный JSON сейчас приводит к HTTP 500.
    pass


def test_studio_profile_rejects_avatar_update_without_file(
    authorized_client, csrf_access_token, local_media_storage
):
    # Настроить LocalStorage во временном каталоге.
    # Отправить PUT с корректными полями профиля и avatar.action = update без файла.
    # Ожидать HTTP 400 и отсутствие каталога profiles. Сейчас API возвращает HTTP 500.
    pass


def test_studio_profile_avatar(app, authorized_client, csrf_access_token, profile_id, local_media_storage):
    # Настроить LocalStorage и загрузить аватар через multipart PUT с avatar.action = update.
    # Проверить HTTP 200, имя и наличие файла на диске, а также сохранение ссылки профиля.
    # Заменить аватар вторым файлом и проверить новую запись и пометку старого файла как удалённого.
    # Отправить avatar.action = delete и проверить удаление связи и пометку второго файла.
    pass


def test_studio_media_migration_preserves_legacy_paths(app):
    # Создать таблицы старой схемы и добавить медиа с исходными именами, путями и признаком удаления.
    # Применить миграцию и сверить записи file и их связи с таблицами медиа.
    # Проверить сохранение исходных имён, путей и пометки удалённого фона.
    # Выполнить downgrade и проверить восстановление старого формата и удаление перенесённых записей.
    pass
