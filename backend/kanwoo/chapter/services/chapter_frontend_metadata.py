from kanwoo.frontend_metadata import FrontendMetadataServiceMixin, FrontendMetadataDTO, FrontentMetadataResouceTypeEnum

from kanwoo.chapter.services.chapter_public import ChapterPublicService


class ChapterFrontendMetadataService(FrontendMetadataServiceMixin):

    def __init__(
        self,
        chapter_public_service: ChapterPublicService
    ):
        self.chapter_public_service = chapter_public_service

    def get(self, chapter_id: int):
        chapter = self.chapter_public_service.get_chapter_by_id(chapter_id)
        manga = chapter.manga

        metadata = FrontendMetadataDTO(
            title=f"Читать глава {chapter.chapter} {manga.name} | kanwoo",
            description="",
            canonical=f"https://kanwoo.ru/chapters/{chapter_id}",
            image=None,
            type=FrontentMetadataResouceTypeEnum.ARTICLE,
            indexable=True,
            published_at=chapter.created_at,
            modified_at=chapter.updated_at
        )

        return metadata
