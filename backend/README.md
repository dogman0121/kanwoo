# Локальный запуск backend

Из каталога `backend`:

```sh
poetry run dev
poetry run dev --disable-postgres
poetry run dev --disable-redis
poetry run dev --disable-seed
poetry run dev --disable-postgres --disable-redis
```

Флаги `--disable-postgres` и `--disable-redis` исключают соответствующие сервисы из запуска и завершения Docker Compose.
С обоими флагами Docker Compose не вызывается. Для отключённых сервисов нужны
доступные PostgreSQL и Redis по адресам из текущих настроек окружения.
Миграции по-прежнему выполняются для настроенной БД. Флаг `--disable-seed`
отключает загрузку начальных данных и сочетается с флагами отключения сервисов.
