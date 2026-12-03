import pytest


pytestmark = pytest.mark.skip(reason="Test implementation pending")


def test_create_chapter_rejects_duplicate_after_both_checks_pass(app, profile_id):
    # Создать перевод и открыть две независимые сессии БД.
    # В обеих сессиях проверить, что главы 1 без дополнительного номера ещё нет.
    # Сохранить главу в первой сессии. Во второй ожидать ChapterWithNumberAlreadyExists.
    # После отката проверить, что номер занят, а глава 1 с дополнительным номером сохраняется.
    pass
