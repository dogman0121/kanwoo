from types import SimpleNamespace
from unittest.mock import Mock

import pytest

from scripts import dev
from scripts.utils.compose_down import compose_down
from scripts.utils.compose_up import compose_up


CASES = [
    ([], ["postgresql", "redis"]),
    (["--disable-postgres"], ["redis"]),
    (["--disable-redis"], ["postgresql"]),
    (["--disable-postgres", "--disable-redis"], []),
]


@pytest.fixture
def dependencies(monkeypatch):
    run = Mock(spec=dev.subprocess.run, return_value=SimpleNamespace(returncode=0))
    upgrade = Mock(spec=dev.upgrade_database, return_value=SimpleNamespace(returncode=0))
    seed = Mock(spec=dev.seed_database)
    processes = Mock(spec=dev._run_dev_processes, return_value=7)
    monkeypatch.setattr(dev.subprocess, "run", run)
    monkeypatch.setattr(dev, "upgrade_database", upgrade)
    monkeypatch.setattr(dev, "seed_database", seed)
    monkeypatch.setattr(dev, "_run_dev_processes", processes)
    monkeypatch.setattr(dev.signal, "signal", Mock(spec=dev.signal.signal))
    return SimpleNamespace(run=run, upgrade=upgrade, seed=seed, processes=processes)


def docker_commands(run):
    return [call.args[0] for call in run.call_args_list]


@pytest.mark.parametrize(("argv", "services"), CASES)
@pytest.mark.parametrize("seed_flags", [[], ["--disable-seed"]])
def test_dev_only_starts_and_removes_enabled_services(dependencies, argv, services, seed_flags):
    # Подготовка: внешние процессы и операции с БД подменены фикстурой.
    prefix = ["docker", "compose", "-f", dev.COMPOSE_FILE]

    # Действие: запускаем обычную точку входа с выбранными флагами.
    result = dev.main([*argv, *seed_flags])

    # Проверка: отключённые сервисы не запускаются и не удаляются.
    assert result == 7
    assert docker_commands(dependencies.run) == ([
        [*prefix, "up", "-d", "--wait", *services],
        [*prefix, "down", *services],
    ] if services else [])
    dependencies.upgrade.assert_called_once_with()
    if seed_flags:
        dependencies.seed.assert_not_called()
    else:
        dependencies.seed.assert_called_once_with()
    dependencies.processes.assert_called_once_with()


@pytest.mark.parametrize(("argv", "services"), CASES[:-1])
def test_docker_start_failure_only_cleans_up_enabled_services(dependencies, argv, services):
    # Подготовка: Docker сообщает об ошибке запуска.
    dependencies.run.return_value.returncode = 1
    prefix = ["docker", "compose", "-f", dev.COMPOSE_FILE]

    # Действие и проверка ожидаемого отказа.
    with pytest.raises(BrokenPipeError, match="Docker"):
        dev.main(argv)

    # Проверка: cleanup не затрагивает отключённые сервисы.
    assert docker_commands(dependencies.run) == [
        [*prefix, "up", "-d", "--wait", *services],
        [*prefix, "down", *services],
    ]
    dependencies.upgrade.assert_not_called()
    dependencies.seed.assert_not_called()
    dependencies.processes.assert_not_called()


@pytest.mark.parametrize(("argv", "services"), CASES)
def test_migration_failure_only_cleans_up_enabled_services(dependencies, argv, services):
    # Подготовка: применение миграций завершается ошибкой.
    dependencies.upgrade.return_value.returncode = 1
    prefix = ["docker", "compose", "-f", dev.COMPOSE_FILE]

    # Действие и проверка ожидаемого отказа.
    with pytest.raises(BrokenPipeError):
        dev.main(argv)

    # Проверка: cleanup выполнен, последующие шаги не запущены.
    assert docker_commands(dependencies.run) == ([
        [*prefix, "up", "-d", "--wait", *services],
        [*prefix, "down", *services],
    ] if services else [])
    dependencies.seed.assert_not_called()
    dependencies.processes.assert_not_called()


@pytest.mark.parametrize(("helper", "arguments"), [
    (compose_up, ["up", "-d", "--wait"]),
    (compose_down, ["down"]),
])
def test_compose_helpers_keep_existing_calls_without_service_selection(dependencies, helper, arguments):
    # Подготовка: другие скрипты вызывают обёртки без списка сервисов.
    path = "docker/docker-compose.test.yml"

    # Действие: используем прежний интерфейс вызова.
    helper(path)

    # Проверка: по умолчанию Compose продолжает работать со всем стеком.
    assert docker_commands(dependencies.run) == [["docker", "compose", "-f", path, *arguments]]
