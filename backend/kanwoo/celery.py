from collections.abc import Mapping

from celery import Celery, Task
from flask import Flask

from kanwoo.chapter.tasks import MAKE_COMPUTE_DYNAMIC_LIGHT_TASKS_NAME, MAKE_OPTIMIZE_CHAPTER_PAGES_TASKS_NAME


def create_celery_app(app: Flask) -> Celery:
    class FlaskTask(Task):
        def __call__(self, *args: object, **kwargs: object) -> object:
            with app.app_context():
                return self.run(*args, **kwargs)

    celery_app = Celery(app.name, task_cls=FlaskTask)
    app.extensions["celery"] = celery_app
    return celery_app


def setup_cron_tasks(celery_app):
    @celery_app.on_after_configure.connect(sender=celery_app, weak=False)
    def setup_periodic_tasks(sender: Celery, **kwargs: object) -> None:
        sender.add_periodic_task(
            3600,
            sender.signature(MAKE_OPTIMIZE_CHAPTER_PAGES_TASKS_NAME),
            name="optimize-waiting-chapters-hourly",
        )

        sender.add_periodic_task(
            3600,
            sender.signature(MAKE_COMPUTE_DYNAMIC_LIGHT_TASKS_NAME),
            name="compute-missing-dynamic-light-hourly",
        )

def configure_celery(celery_app: Celery, config: Mapping[str, object]) -> None:
    celery_app.set_default()

    setup_cron_tasks(celery_app)

    celery_app.config_from_object(config, force=True)


def setup_celery(app):
    app.config["CELERY"] = {
        "broker_url": "redis://localhost",
        "task_ignore_result": True,
        "worker_concurrency": 1,
        "worker_prefetch_multiplier": 1,
        **app.config.get("CELERY", {}),
    }
    app.config.from_prefixed_env()
    if broker_uri := app.config.get("CELERY_BROKERY_URI"):
        app.config["CELERY"]["broker_url"] = broker_uri
    celery_app = create_celery_app(app)
    configure_celery(celery_app, app.config["CELERY"])

    return celery_app
