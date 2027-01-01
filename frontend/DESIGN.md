# DESIGN: переиспользуемый UI фронтенда

Этот справочник помогает выбрать готовый компонент и найти работающий пример перед созданием нового UI.
Архитектура запросов описана в [docs/architecture.md](docs/architecture.md), правила разработки — в
[docs/agreements.md](docs/agreements.md), правила тестов — в [общем руководстве](../docs/testing.md).

Каталог составлен по текущим экспортам и статическим импортам TypeScript, включая относительные пути и `@/`.
В нём перечислены все 51 файл `src/components` и 89 файлов компонентов `features`, импортируемых минимум двумя другими исходными файлами.
К потребителям относятся также файлы, через которые собирается публичный API модуля; число импортов не равно числу показов на экране.
Рядом с каждым элементом есть ссылки на исходник и примеры потребителей. Отсутствие импортов или незавершённая реализация отмечены явно.
Внутренние функции одного файла не считаются отдельным общим API. Тестовые файлы не учитываются как потребители.

## Как выбрать готовое решение

| Сценарий | Что использовать |
| --- | --- |
| Сообщить об успехе или ошибке из компонента либо thunk | `dispatch(openSnackbar({ type, message }))`; отрисовка уже есть в `UI` |
| Предложить войти гостю | `setAuthSnackbarOpen(true)`; открыть сам диалог входа — `setAuthModalOpen(true)` |
| Защитить кнопку активным профилем | `AppButton authRequired` либо `ButtonWithAuthorization`; серверная проверка прав всё равно обязательна |
| Подтвердить удаление или уход с формы | `Confirmation`; вариант кнопки с фиксированным текстом — `ButtonWithConfirm` |
| Открыть глобальное действие | Action из `features/global/states/app/slice.ts`; не добавляй ещё один `UI` на страницу |
| Список загружается либо нужна повторная попытка | `LoadingBox`, `LoadingError`, профильный skeleton |
| Содержимое мобильной страницы или нижней панели | `MobileContainer`, `AppPageHeader`, `BottomPanel` |
| Форма студии, настроек или админки | Семейство `EditLayout`, `EditDrawer`, `EditBody`, `EditInput`, `EditSelect` |
| Выбор и подготовка картинки | `EditImageInput`, `ImageCropperDialog`, `AvatarCropper`; для страниц главы — `EditMultipleFilesInput` |
| Манга, коллекция или пост в нескольких разделах | `MangaItem`, `CollectionBlock`, `PostCard`; соблюдай их требования к данным и Redux |
| История и уведомления по дням | `DateList` → `DateListGroup` → `DateListItem` |

## Тема, состояние и граница клиента

Источник оформления — [main.theme.ts](src/constants/themes/main.theme.ts). Используй `sx`, `theme.spacing`,
`theme.breakpoints`, `palette.text`, `palette.background`, `divider` и `theme.zIndex`, чтобы компонент работал в обеих цветовых схемах.
В текущей теме шаг spacing — **5 px**, `shape.borderRadius` — **6 px**; `h1/h2/h3/h4/h5` — **24/20/18/16/14 px**,
основной текст — **14 px**, подпись — **12 px**. Breakpoints: `xs=0`, `sm=600`, `md=900`, `lg=1240`, `xl=1536`.
Значения берутся из темы, а не задаются повторно в каждом компоненте.

Геометрию адаптируй через `sx` и breakpoints. Глобальный `selectDeviceType` выбирает отдельный mobile/desktop сценарий;
это отдельное состояние, а не автоматический синоним `useMediaQuery`.
[ThemeSwitch](src/app/_components/userMenu/ThemeSwitch.tsx) переключает `system → light → dark → system` через `useColorScheme`.

Интерактивный пример должен находиться в клиентском поддереве. Доступ к Redux — через
[useAppDispatch / useAppSelector / useAppStore](src/lib/state/hooks.ts). Запросы бизнес-логики выполняются через `createAsyncThunk`.
Некоторые старые компоненты ниже содержат прямой `clientFetch`; это описание существующего кода, не шаблон для новых запросов.

## Глобальный UI: один экземпляр на приложение

[RootLayout](src/app/layout.tsx) подключает тему и провайдеры в таком порядке:

```text
ThemeProvider → StoreProvider → MetaProvider → AuthProfileProvider → AppProvider
                                                                       ├─ children
                                                                       └─ UI
```

[UI.tsx](src/app/_components/UI.tsx) читает selectors из [app slice](src/features/global/states/app/slice.ts)
и управляет общими окнами через props. Вызывающий компонент или thunk отправляет action; страницу не нужно оборачивать новым диалогом.

| Действие | Payload | Что показывает `UI` | Закрытие |
| --- | --- | --- | --- |
| `openSnackbar` | `{ type: "success" \| "error", message: string }` | Общий `AppSnackbar`, `selectSnackbarOpen` / `selectSnackbarContext` | `closeSnackbar()` |
| `setAuthSnackbarOpen` | `boolean` | `AppSnackbar` с просьбой авторизоваться, `selectAuthSnackbarOpen` | `setAuthSnackbarOpen(false)` |
| `setAuthModalOpen` | `boolean` | [AuthModal](src/features/auth/components/AuthModal.tsx), `selectAuthDialogOpen` | `setAuthModalOpen(false)` |
| `openReportDialog` | `{ type: "profile" \| "manga" \| "chapter", entityID: string \| number }` | [ReportDialog](src/components/ReportDialog.tsx), selectors `selectReportDialogOpen` / `selectReportDialogContext` | `closeReportDialog()` |
| `openShareBackdrop` | Относительный путь, например `/manga/sample` | [Share](src/components/Share.tsx), `selectShareBackdropOpen` / `selectShareBackgropLink` (написание в коде) | `closeShareBackdrop()` |
| `setCreateCollectionDialogOpen` | `boolean` | [CreateCollectionDialog](src/features/collection/components/CreateDialog.tsx) | `setCreateCollectionDialogOpen(false)` |
| `openCollectionDialog` | `{ mangaId: number }` | [MangaAddRemoveDialog](src/features/collection/components/MangaAddRemoveDialog.tsx): выбор коллекций для манги | `closeCollectionDialog()` |
| `setSearchModalOpen` | `boolean` | [SearchModal](src/features/search/components/SearchModal.tsx) | `setSearchModalOpen(false)` |

Глобальный snackbar хранит одно сообщение: новый `openSnackbar` заменяет его контекст.
`init({ deviceType })` и `setDeviceType` настраивают режим приложения, но сами не открывают окно.
Для глобального UI достаточно вызова action из уже подключённого Redux-поддерева.

### Пример: сообщение и общие окна

```tsx
"use client"

import { Button, Stack } from "@mui/material"
import { useAppDispatch } from "@/lib/state/hooks"
import {
    openSnackbar,
    openShareBackdrop,
    openCollectionDialog,
    setAuthModalOpen,
} from "@/features/global/states/app/slice"

export default function CommonActions({ mangaId, path }: { mangaId: number, path: string }) {
    const dispatch = useAppDispatch()

    return (
        <Stack direction="row" spacing={2}>
            <Button onClick={() => dispatch(openSnackbar({ type: "success", message: "Готово" }))}>
                Показать сообщение
            </Button>
            <Button onClick={() => dispatch(openShareBackdrop(path))}>Поделиться</Button>
            <Button onClick={() => dispatch(openCollectionDialog({ mangaId }))}>В коллекцию</Button>
            <Button onClick={() => dispatch(setAuthModalOpen(true))}>Войти</Button>
        </Stack>
    )
}
```

В thunk используется тот же `dispatch(openSnackbar(...))`, без React hooks. Пример обработки ошибок —
[thunks постов](src/features/post/states/thunks.ts). Если thunk уже показывает ошибку, повторный snackbar в компоненте её продублирует.
Для ссылок используй [routes и toHref](src/constants/routes/main.routes.ts): `Share` сам добавляет `NEXT_PUBLIC_SITE_URL`,
поэтому передача полного URL вместо относительного пути даст неверный адрес.

### Пример: локальное подтверждение действия

```tsx
"use client"

import { Button } from "@mui/material"
import Confirmation from "@/components/Confirmation"
import { deletePost } from "@/features/post/states/thunks"
import { useAppDispatch } from "@/lib/state/hooks"

export default function DeletePostButton({ postId }: { postId: number }) {
    const dispatch = useAppDispatch()
    return (
        <Confirmation message="Удалить пост?" onConfirm={() => { dispatch(deletePost(postId)) }}>
            <Button color="error">Удалить</Button>
        </Confirmation>
    )
}
```

`Confirmation` хранит своё состояние и заменяет `onClick` дочернего элемента. Не помещай удаление в его `children.onClick`.
Проверку доступности действия бери из соответствующей предметной области; реальный пример —
[PostOptions](src/features/post/components/PostOptions.tsx).

## Каталог всех файлов src/components

Таблицы перечисляют экспортируемые строительные блоки, их контракт и реальные места подключения.
Указаны первые два потребителя; остальные можно найти по импорту исходного файла.

### Базовые элементы приложения

| Исходник и экспорты | Назначение | Основной контракт | Где используется |
| --- | --- | --- | --- |
| [app/AppBackdrop.tsx](<src/components/app/AppBackdrop.tsx>); `AppBackdropProps`, `AppBackdropContent`, `AppBackdrop` | Нижняя карточка поверх затемнения: варианты меню и настроек на мобильном экране. | `AppBackdrop`: `open`, `onClose`, `children`; `AppBackdropContent`: `BoxProps`. Клики внутри тоже всплывают в backdrop. | [components/Share.tsx](<src/components/Share.tsx>); [features/collection/components/CollectionMobileOptions.tsx](<src/features/collection/components/CollectionMobileOptions.tsx>); ещё 2 |
| [app/AppButton.tsx](<src/components/app/AppButton.tsx>); `AppButtonProps`, `AppButton` | Действие с необязательной проверкой активного профиля и индикацией ожидания. | `ButtonProps`, `authRequired`, `loadingEnabled`, `loading`, `onClick`. Для ожидания обработчик должен вернуть Promise; ошибка Promise остаётся ответственностью вызывающего кода. | [components/loading/LoadingBox.tsx](<src/components/loading/LoadingBox.tsx>); [features/collection/pages/CollectionPageDesktop.tsx](<src/features/collection/pages/CollectionPageDesktop.tsx>) |
| [app/AppModal.tsx](<src/components/app/AppModal.tsx>); `AppModal` | Центрированная модальная карточка с заголовком и кнопкой закрытия. | `title` + `ModalProps`; сейчас нет потребителей. `onClose` вызывается кнопкой, но не передаётся вложенному `Modal`. | Нет статических потребителей в `src` (тесты исключены) |
| [app/AppPageHeader.tsx](<src/components/app/AppPageHeader.tsx>); `AppMobileHeader`, `AppMobilePageHeader`, `BackButton`, `AppPageHeader`, `AppPageHeader` | Заголовок страницы: крупный desktop или мобильный toolbar; кнопка возврата. | `AppPageHeader`: `label`, `disableMobile`, `startAdornment`, `endAdornment`; `AppMobilePageHeader` — только мобильная шапка. `BackButton` возвращает назад либо на главную. | [features/collection/pages/AuthProfileCollectionsPageDesktop.tsx](<src/features/collection/pages/AuthProfileCollectionsPageDesktop.tsx>); [features/collection/pages/AuthProfileCollectionsPageMobile.tsx](<src/features/collection/pages/AuthProfileCollectionsPageMobile.tsx>); ещё 8 |
| [app/AppSnackbar.tsx](<src/components/app/AppSnackbar.tsx>); `AppSnackbar` | Краткое уведомление об успехе или ошибке; общий экземпляр размещён в `UI`. | `open`, `onClose`, `variant: "success" \| "error"`, `message`; автозакрытие через 3000 мс. Глобальный сценарий запускается через `openSnackbar`. | [app/(default-layout)/_layouts/Footer.tsx](<src/app/(default-layout)/_layouts/Footer.tsx>); [app/_components/UI.tsx](<src/app/_components/UI.tsx>); ещё 6 |
| [app/AppTabs.tsx](<src/components/app/AppTabs.tsx>); `AppTabContext`, `AppTab`, `AppTabList`, `AppTabPanel` | Вкладки в едином оформлении для профиля и страницы манги. | `AppTabContext`, `AppTab`, `AppTabList`, `AppTabPanel`; API соответствующих MUI Tabs. Согласовывай `value` вкладки и панели. | [features/manga/components/mobile/MobileSections.tsx](<src/features/manga/components/mobile/MobileSections.tsx>); [features/manga/pages/MangaDesktopPage.tsx](<src/features/manga/pages/MangaDesktopPage.tsx>); ещё 1 |

### Макет редактирования и поля форм

| Исходник и экспорты | Назначение | Основной контракт | Где используется |
| --- | --- | --- | --- |
| [edit/Caption.tsx](<src/components/edit/Caption.tsx>); `EditCaption` | Пояснение к полю формы. | `EditCaption`: `TypographyProps`; используй рядом с `EditLabel` и полем, если нужна подсказка. | [components/edit/EditSelect.tsx](<src/components/edit/EditSelect.tsx>); [components/edit/ImageInput.tsx](<src/components/edit/ImageInput.tsx>); ещё 6 |
| [edit/EditBody.tsx](<src/components/edit/EditBody.tsx>); `EditBody` | Расширяемая основная часть редактора рядом с drawer. | `children`; `flexGrow: 1`, `minWidth: 0` предотвращают распирание макета. | [app/(default-layout)/me/settings/layout.tsx](<src/app/(default-layout)/me/settings/layout.tsx>); [app/(default-layout)/settings/layout.tsx](<src/app/(default-layout)/settings/layout.tsx>); ещё 5 |
| [edit/EditDrawer.tsx](<src/components/edit/EditDrawer.tsx>); `EditDrawer` | Общее левое меню редактора: студия, админка, настройки. | `DrawerProps`, `drawerWidth` (число либо значения по breakpoint), `hideCloseButton`; `variant` по умолчанию `permanent`, ширина 280. | [app/(default-layout)/me/settings/layout.tsx](<src/app/(default-layout)/me/settings/layout.tsx>); [app/(default-layout)/settings/layout.tsx](<src/app/(default-layout)/settings/layout.tsx>); ещё 5 |
| [edit/EditDrawerContainer.tsx](<src/components/edit/EditDrawerContainer.tsx>); `EditDrawerContainer` | Обёртка области боковой навигации редактора. | `children`; комбинируется с `EditDrawer` и `EditLayout`. | [app/(default-layout)/me/settings/layout.tsx](<src/app/(default-layout)/me/settings/layout.tsx>); [app/(default-layout)/settings/layout.tsx](<src/app/(default-layout)/settings/layout.tsx>); ещё 4 |
| [edit/EditHeader.tsx](<src/components/edit/EditHeader.tsx>); `EditPageHeader`, `EditPageTitle`, `EditPageNavbar`, `EditHeader` | Заголовок и панель действий редактируемой сущности. | Default `EditHeader` — `TypographyProps`; именованные `EditPageHeader(children, underline?)`, `EditPageTitle(TypographyProps)`, `EditPageNavbar(children, sticky?, sx?)`. | [app/(default-layout)/settings/security/page.tsx](<src/app/(default-layout)/settings/security/page.tsx>); [app/(default-layout)/studio/manga/[slug]/translations/PPage.tsx](<src/app/(default-layout)/studio/manga/[slug]/translations/PPage.tsx>); ещё 12 |
| [edit/EditHeaderNav.tsx](<src/components/edit/EditHeaderNav.tsx>); `EditHeaderNav` | Липкая строка кнопок сохранения и других действий в редакторе. | `buttons?: ReactElement`; располагается с отступом от верхней панели 54 px. | [app/(default-layout)/studio/manga/[slug]/translations/PPage.tsx](<src/app/(default-layout)/studio/manga/[slug]/translations/PPage.tsx>); [features/profile-settings/pages/DesktopNotificationSettingsPage.tsx](<src/features/profile-settings/pages/DesktopNotificationSettingsPage.tsx>); ещё 8 |
| [edit/EditLayout.tsx](<src/components/edit/EditLayout.tsx>); `EditLayout` | Общий flex-макет редактора с боковым меню и основной областью. | `children`; обычно содержит `EditDrawerContainer` и `EditBody`. | [app/(default-layout)/me/settings/layout.tsx](<src/app/(default-layout)/me/settings/layout.tsx>); [app/(default-layout)/settings/layout.tsx](<src/app/(default-layout)/settings/layout.tsx>); ещё 6 |
| [edit/EditPageContainer.tsx](<src/components/edit/EditPageContainer.tsx>); `EditPageContainer` | Единые отступы содержимого страниц редактирования. | Styled `Box`: `BoxProps`, `sx`, `children`; применяется вокруг формы или панели действий. | [app/(default-layout)/settings/security/page.tsx](<src/app/(default-layout)/settings/security/page.tsx>); [components/edit/EditHeader.tsx](<src/components/edit/EditHeader.tsx>); ещё 15 |
| [edit/EditSectionsButton.tsx](<src/components/edit/EditSectionsButton.tsx>); `EditSectionsButton` | Кнопка раздела в меню редактирования. | Styled `ListItemButton`: props MUI; используй для действия без перехода по ссылке. | [app/(default-layout)/studio/chapters/[id]/layout.tsx](<src/app/(default-layout)/studio/chapters/[id]/layout.tsx>); [app/(default-layout)/studio/translations/[id]/layout.tsx](<src/app/(default-layout)/studio/translations/[id]/layout.tsx>); ещё 3 |
| [edit/EditSectionsLinkButton.tsx](<src/components/edit/EditSectionsLinkButton.tsx>); `EditSectionsLinkButton` | Кнопка раздела редактора с переходом Next.js. | `link: string` + `ListItemButtonProps`; адрес собирай через `routes` / `toHref`. | [app/(default-layout)/me/settings/layout.tsx](<src/app/(default-layout)/me/settings/layout.tsx>); [app/(default-layout)/settings/layout.tsx](<src/app/(default-layout)/settings/layout.tsx>); ещё 5 |
| [edit/EditSelect.tsx](<src/components/edit/EditSelect.tsx>); `EditSelect` | Select в оформлении редактора с общей подписью и пояснением. | `SelectProps` + `caption?`; значения и обработчик изменения задаёт форма. | [features/manga/forms/components/MangaAdult.tsx](<src/features/manga/forms/components/MangaAdult.tsx>); [features/manga/forms/components/MangaGenres.tsx](<src/features/manga/forms/components/MangaGenres.tsx>); ещё 5 |
| [edit/ImageInput.tsx](<src/components/edit/ImageInput.tsx>); `EditImageInput` | Одиночное изображение: выбор, предпросмотр, проверка размера, обрезка и удаление. | `label`, `caption`, `value: File \| string \| null`, `onChange(File \| null)`, `maxFileSize?`, `cropperDisabled?`, размеры и `cropperProps`. Загрузку на сервер выполняет форма. | [features/studio/components/ui/manga/Background.tsx](<src/features/studio/components/ui/manga/Background.tsx>); [features/studio/components/ui/manga/Poster.tsx](<src/features/studio/components/ui/manga/Poster.tsx>); ещё 3 |
| [edit/Input.tsx](<src/components/edit/Input.tsx>); `EditInputProps`, `EditInput` | Текстовое поле редактора с общей подписью и пояснением. | `label?`, `caption?`, `boxProps?`, `inputProps?: TextFieldProps`. `value`, `onChange`, `error` и `helperText` передавай внутри `inputProps`. | [app/(default-layout)/settings/security/page.tsx](<src/app/(default-layout)/settings/security/page.tsx>); [features/manga/forms/components/MangaDescription.tsx](<src/features/manga/forms/components/MangaDescription.tsx>); ещё 12 |
| [edit/InputInput.tsx](<src/components/edit/InputInput.tsx>); `EditInputInput`, `EditInputInput` | Базовый styled `TextField`, из которого собирается `EditInput`. | `EditInputInput`: `TextFieldProps`; внутренний строительный блок, обычно используется через `EditInput`. | [components/edit/Input.tsx](<src/components/edit/Input.tsx>) |
| [edit/Label.tsx](<src/components/edit/Label.tsx>); `EditLabel`, `EditLabel` | Общая подпись поля редактирования. | `EditLabel`: styled `Typography`, принимает `TypographyProps`. | [components/edit/EditSelect.tsx](<src/components/edit/EditSelect.tsx>); [components/edit/ImageInput.tsx](<src/components/edit/ImageInput.tsx>); ещё 7 |
| [edit/MultipleFilesInput.tsx](<src/components/edit/MultipleFilesInput.tsx>); `EditFile`, `UploadStatus`, `EditMultipleFilesInput` | Список страниц главы: добавление, перетаскивание, сортировка, предпросмотр и состояния загрузки. | `EditMultipleFilesInput`: `value: EditFile[]`, `onChange`, `uploadStatuses?`, `onRetryUpload?`, `sx?`; типы `EditFile` и `UploadStatus` экспортируются. Сам компонент не отправляет файлы на сервер. | [features/studio/forms/UpdateChapterInfoForm.tsx](<src/features/studio/forms/UpdateChapterInfoForm.tsx>); [features/studio/forms/inputs/ChapterPagesInput.tsx](<src/features/studio/forms/inputs/ChapterPagesInput.tsx>) |

### Списки по датам

| Исходник и экспорты | Назначение | Основной контракт | Где используется |
| --- | --- | --- | --- |
| [date-list/DateList.tsx](<src/components/date-list/DateList.tsx>); `DateList` | Общий вертикальный список групп истории чтения или уведомлений. | `children`; задаёт интервалы между уже сформированными группами, сам не группирует данные. | [features/history/components/HistoryList.tsx](<src/features/history/components/HistoryList.tsx>); [features/notifications/components/NotificationsPageList.tsx](<src/features/notifications/components/NotificationsPageList.tsx>) |
| [date-list/DateListGroup.tsx](<src/components/date-list/DateListGroup.tsx>); `DateListGroup` | Группа элементов за день с заголовком и возможностью свернуть. | `date` в формате `YYYY-MM-DD`, `children`, `allowHide` (по умолчанию `true`). При `false` выводит несворачиваемую секцию. | [features/history/components/HistoryDateGroup.tsx](<src/features/history/components/HistoryDateGroup.tsx>); [features/notifications/components/NotificationsPageList.tsx](<src/features/notifications/components/NotificationsPageList.tsx>) |
| [date-list/DateListItem.tsx](<src/components/date-list/DateListItem.tsx>); `DateListItem` | Строка истории или уведомления с опциональной ссылкой и дополнительными действиями. | `href?`, `children`, `startAdornment?`, `endAdornment?`; без `href` строка не становится ссылкой. | [features/history/components/ProgressItem.tsx](<src/features/history/components/ProgressItem.tsx>); [features/notifications/components/NotificationItem.tsx](<src/features/notifications/components/NotificationItem.tsx>) |
| [date-list/format-date.ts](<src/components/date-list/format-date.ts>); `formatDate` | Общая подпись даты группы: «Сегодня», «Вчера» и русская календарная дата. | `formatDate(dateString, now?)`; ожидает `YYYY-MM-DD`. `now` позволяет явно задать текущую дату. | [components/date-list/DateListGroup.tsx](<src/components/date-list/DateListGroup.tsx>) |

### Постеры, skeleton и иконки

| Исходник и экспорты | Назначение | Основной контракт | Где используется |
| --- | --- | --- | --- |
| [icons/CommentsIcon.tsx](<src/components/icons/CommentsIcon.tsx>); `CommentsIcon` | Общая SVG-иконка комментариев для постов и читалки. | `CommentsIcon`: `SvgIconProps`; размер и цвет задаются стандартными props MUI. | [features/post/components/PostActions.tsx](<src/features/post/components/PostActions.tsx>); [features/reader/components/NavigationButtons.tsx](<src/features/reader/components/NavigationButtons.tsx>) |
| [icons/FavouriteIcons.tsx](<src/components/icons/FavouriteIcons.tsx>); `FavouriteOutlinedIcon`, `FavouriteFilledIcon` | Парные иконки выбранного и невыбранного лайка. | `FavouriteOutlinedIcon`, `FavouriteFilledIcon`; собственных props сейчас нет, размер задаётся окружающим элементом. | [features/comment/components/ui/CommentActions.tsx](<src/features/comment/components/ui/CommentActions.tsx>); [features/post/components/PostActions.tsx](<src/features/post/components/PostActions.tsx>) |
| [poster/PosterSkeleton.tsx](<src/components/poster/PosterSkeleton.tsx>); `PosterSkeleton` | Заглушка постера в пропорции 2:3 на время загрузки. | `width?`, `sx?`; используется, например, в истории чтения. | [features/history/components/DesktopReadingProgressSkeleton.tsx](<src/features/history/components/DesktopReadingProgressSkeleton.tsx>) |
| [poster/PostersStack.tsx](<src/components/poster/PostersStack.tsx>); `PostersStackProps`, `PostersStack` | Стопка из трёх постеров для визуального представления коллекции. | `middleSrc`, `leftSrc`, `rightSrc`, `width`; объявленный в типе `slotProps` текущей функцией не применяется. | [features/collection/components/CollectionBlock.tsx](<src/features/collection/components/CollectionBlock.tsx>); [features/collection/components/MangaAddRemoveDialog.tsx](<src/features/collection/components/MangaAddRemoveDialog.tsx>) |

### Диалоги, ввод, контейнеры и остальные элементы

| Исходник и экспорты | Назначение | Основной контракт | Где используется |
| --- | --- | --- | --- |
| [AvatarCropper.tsx](<src/components/AvatarCropper.tsx>); `AvatarCropper` | Подготовка аватара с заданным размером поверх общего кроппера. | `src`, `open`, `onClose`, `onCrop(File)`, `width`, `height`, `aspectRatio`. | [features/profile/components/AvatarCircleInput.tsx](<src/features/profile/components/AvatarCircleInput.tsx>); [features/profile/forms/inputs/ProfileAvatarInput.tsx](<src/features/profile/forms/inputs/ProfileAvatarInput.tsx>) |
| [BottomPanel.tsx](<src/components/BottomPanel.tsx>); `BottomPanelHeader`, `BottomPanelBody`, `BottomPanelProps`, `BottomPanel` | Открываемая снизу панель для комментариев, глав и предпросмотра каталога. | `BottomPanel`: `open`, `onOpen?`, `onClose?`, `sx`, `children`; `BottomPanelHeader` и `BottomPanelBody` оформляют содержимое. `sx` панели применяется к paper. | [features/catalog/components/MangaResults.tsx](<src/features/catalog/components/MangaResults.tsx>); [features/comment/components/CommentsPanel.tsx](<src/features/comment/components/CommentsPanel.tsx>); ещё 1 |
| [ButtonWithAuthorization.tsx](<src/components/ButtonWithAuthorization.tsx>); `ButtonWithAuthorization` | Кнопка, всегда требующая активного профиля; гостю показывает запрос авторизации. | `ButtonProps`, `onUnauthorized?`; при отказе вызывает `preventDefault`, открывает auth-snackbar и не выполняет `onClick`. | [features/catalog/components/MangaResults.tsx](<src/features/catalog/components/MangaResults.tsx>); [features/collection/pages/CollectionPageDesktop.tsx](<src/features/collection/pages/CollectionPageDesktop.tsx>); ещё 1 |
| [ButtonWithConfirm.tsx](<src/components/ButtonWithConfirm.tsx>); `ButtonWithConfirm` | Кнопка с фиксированным диалогом подтверждения, например действие модератора. | `ButtonProps`; передаёт исходное событие в `onClick` только после ответа «Да». Для произвольного триггера и текста есть `Confirmation`. | [features/admin/components/ModerationActions.tsx](<src/features/admin/components/ModerationActions.tsx>) |
| [Confirmation.tsx](<src/components/Confirmation.tsx>); `Confirmation` | Подтверждение удаления или ухода с несохранённой формы вокруг существующей кнопки либо пункта меню. | `children` — один ReactElement с `onClick`, `onConfirm`, `message?`. Заменяет `onClick` ребёнка; действие помещай в `onConfirm`. | [features/collection/components/CollectionMobileOptions.tsx](<src/features/collection/components/CollectionMobileOptions.tsx>); [features/collection/pages/CollectionPageDesktop.tsx](<src/features/collection/pages/CollectionPageDesktop.tsx>); ещё 2 |
| [FileInput.tsx](<src/components/FileInput.tsx>); `FileInput` | Заглушка: возвращает пустой фрагмент. | Параметров и потребителей нет. Для текущих сценариев смотри `EditImageInput` и `EditMultipleFilesInput`. | Нет статических потребителей в `src` (тесты исключены) |
| [ImageCropperDialog.tsx](<src/components/ImageCropperDialog.tsx>); `ImageCropperDialog` | Общий диалог обрезки изображения, используемый аватаром, обложкой и редактором. | `imageSrc`, `open`, `onClose`, `onCropp?(File)` — именно такое написание callback; размеры, `aspectRatio`, `cropperProps`, `title`, `cancelLabel`, `maxWidth`. Результат — JPEG. | [components/AvatarCropper.tsx](<src/components/AvatarCropper.tsx>); [components/edit/ImageInput.tsx](<src/components/edit/ImageInput.tsx>); ещё 1 |
| [LanguageSelect.tsx](<src/components/LanguageSelect.tsx>); `LanguageSelect` | Выбор языка перевода в формах студии. | `SelectProps`; в текущей реализации доступен только русский язык со значением `1`. | [features/studio/forms/CreateMangaTranslationForm.tsx](<src/features/studio/forms/CreateMangaTranslationForm.tsx>); [features/studio/forms/CreateProfileTranslationForm.tsx](<src/features/studio/forms/CreateProfileTranslationForm.tsx>) |
| [MangaSelectWithSearch.tsx](<src/components/MangaSelectWithSearch.tsx>); `MangaSelectWithSearch` | Поиск и выбор одной манги для формы перевода либо добавления в коллекцию. | `value?: MangaShort \| null`, `onChange?(MangaShort \| null)`, `sx`; поиск с debounce. Сейчас использует прямой `clientFetch`, не служит образцом для новых запросов бизнес-логики. | [features/collection/components/AddMangaDialog.tsx](<src/features/collection/components/AddMangaDialog.tsx>); [features/studio/forms/CreateMangaTranslationForm.tsx](<src/features/studio/forms/CreateMangaTranslationForm.tsx>); ещё 1 |
| [MobileContainer.tsx](<src/components/MobileContainer.tsx>); `MobileContainer` | Общий контейнер содержимого мобильной страницы. | `BoxProps`, `sx`, `children`; базовые горизонтальные отступы `px: 2` и нижний `pb: 2`. | [features/collection/pages/AuthProfileCollectionsPageMobile.tsx](<src/features/collection/pages/AuthProfileCollectionsPageMobile.tsx>); [features/collection/pages/CollectionPageMobile.tsx](<src/features/collection/pages/CollectionPageMobile.tsx>); ещё 3 |
| [MobilePageNavigation.tsx](<src/components/MobilePageNavigation.tsx>); нет экспортов | Пустой файл без реализации и экспортов. | Нельзя использовать как готовую мобильную навигацию. | Нет статических потребителей в `src` (тесты исключены) |
| [OpenGraphMeta.tsx](<src/components/OpenGraphMeta.tsx>); `OpenGraphMeta` | Компонент метаданных на `next/head` без текущих потребителей. | `title`, `description`, `url`, `image?`, `siteName?`; не является подключённым механизмом метаданных App Router. | Нет статических потребителей в `src` (тесты исключены) |
| [PrivacySelect.tsx](<src/components/PrivacySelect.tsx>); `Privacy`, `PrivacySelect` | Выбор публичного, приватного доступа или доступа по ссылке. | `SelectProps`; экспорт `Privacy`: `PRIVATE = 1`, `PUBLIC = 2`, `LINK = 3`. Для проверки прав используется сервер, селект только формирует ввод. | [features/admin/forms/CreateMangaForm.tsx](<src/features/admin/forms/CreateMangaForm.tsx>); [features/collection/components/CreateDialog.tsx](<src/features/collection/components/CreateDialog.tsx>); ещё 14 |
| [ReportDialog.tsx](<src/components/ReportDialog.tsx>); `ReportForm`, `ReportDialogProps`, `ReportDialog` | Глобальная форма жалобы на профиль, мангу или главу. | `open`, `onClose`, `context: { type, entityID }`; смонтирован в `UI`, открывается через `openReportDialog`. Отправка жалобы в `handleReport` пока не реализована. | [app/_components/UI.tsx](<src/app/_components/UI.tsx>) |
| [ScrollableBox.tsx](<src/components/ScrollableBox.tsx>); `ScrollableBox` | Прокручиваемая область с оформлением scrollbar из темы. | Styled `Box`: `BoxProps`; например, результаты поиска внутри модального окна. | [features/search/components/SearchModal.tsx](<src/features/search/components/SearchModal.tsx>) |
| [Share.tsx](<src/components/Share.tsx>); `ShareMobile`, `ShareDesktop`, `Share` | Общий сценарий «Поделиться»: диалог на desktop и нижняя карточка на mobile. | `Share`, `ShareDesktop`, `ShareMobile`: `open`, `onClose`, `link`; глобальный action получает относительный путь. Компонент добавляет `NEXT_PUBLIC_SITE_URL`. | [app/_components/UI.tsx](<src/app/_components/UI.tsx>) |
| [SiteLogo.tsx](<src/components/SiteLogo.tsx>); `SiteLogo` | SVG-логотип в навигации, главной странице и редакторах. | `SvgIconProps`, включая `sx`; используется вместо копирования SVG в каждом макете. | [app/(default-layout)/_layouts/desktop/Layout.tsx](<src/app/(default-layout)/_layouts/desktop/Layout.tsx>); [features/admin/components/AdminEditLayout.tsx](<src/features/admin/components/AdminEditLayout.tsx>); ещё 1 |
| [SuggestMangaDialog.tsx](<src/components/SuggestMangaDialog.tsx>); `SuggestMangaForm`, `SuggestMangaDialog` | Форма предложения отсутствующей манги из поиска: название, источник, комментарий. | `Omit<DialogProps, "children">`, экспорт `SuggestMangaForm`; сейчас напрямую отправляет `clientFetch.post("/manga/suggestions")`. Новые запросы оформляются через thunk. | [features/search/components/SearchModal.tsx](<src/features/search/components/SearchModal.tsx>) |
| [WrapperTypography.tsx](<src/components/WrapperTypography.tsx>); `WrappedText` | Текст, ограниченный заданным числом строк: названия и описания в карточках. | Default-экспорт называется `WrappedText`: `lines: number` + `TypographyProps`, включая `sx`. | [features/chapter/components/ChaptersTabs.tsx](<src/features/chapter/components/ChaptersTabs.tsx>); [features/collection/components/CollectionBlock.tsx](<src/features/collection/components/CollectionBlock.tsx>); ещё 7 |
| [loading/LoadingBox.tsx](<src/components/loading/LoadingBox.tsx>); `LoadingBoxProps`, `LoadingErrorProps`, `LoadingError`, `LoadingBox` | Состояние загрузки списка или секции с ошибкой и повторной попыткой. | `LoadingBox`: `loading`, `error`, `errorMessage`, `onRetry`, `children`, `sx`. Ошибка имеет приоритет над loading. `LoadingError` можно использовать отдельно. | [features/collection/pages/CollectionPageDesktop.tsx](<src/features/collection/pages/CollectionPageDesktop.tsx>); [features/collection/pages/CollectionPageMobile.tsx](<src/features/collection/pages/CollectionPageMobile.tsx>); ещё 8 |

## Переиспользуемые компоненты features

Это готовые предметные компоненты с минимум двумя статическими потребителями. Не переноси их автоматически в `src/components`: зависимость от своего Redux-state или контекста является частью контракта.

### Админка

| Исходник и экспорты | Когда использовать | Контракт и контекст | Примеры |
| --- | --- | --- | --- |
| [admin/components/Accordion.tsx](<src/features/admin/components/Accordion.tsx>); `AdminAccordionActions`, `AdminAccordionDetails`, `AdminAccordionSummary`, `AdminAccordion` | Секции карточек админки с одинаковыми заголовком, телом и действиями. | Четыре компонента `AdminAccordion*` принимают props соответствующих MUI Accordion-элементов. | [features/admin/components/MangaCard.tsx](<src/features/admin/components/MangaCard.tsx>); [features/admin/pages/ProfilesPage.tsx](<src/features/admin/pages/ProfilesPage.tsx>) |
| [admin/components/SearchInput.tsx](<src/features/admin/components/SearchInput.tsx>); `SearchInput` | Поисковое поле в списках манги и профилей админки. | `InputProps`; состояние запроса и его обработчик принадлежат вызывающей странице. | [features/admin/pages/MangaPage.tsx](<src/features/admin/pages/MangaPage.tsx>); [features/admin/pages/ProfilesPage.tsx](<src/features/admin/pages/ProfilesPage.tsx>) |

### Авторизация

| Исходник и экспорты | Когда использовать | Контракт и контекст | Примеры |
| --- | --- | --- | --- |
| [auth/components/Auth.tsx](<src/features/auth/components/Auth.tsx>); `YANDEX_OAUTH_CONTAINER_ID`, `Auth` | Общий контейнер сценариев входа, регистрации и восстановления. | `section?`, `onLogin?`, `onRegister?`; также экспортируется `YANDEX_OAUTH_CONTAINER_ID` для интеграции OAuth. | [app/(custom-layout)/auth/recovery/page.tsx](<src/app/(custom-layout)/auth/recovery/page.tsx>); [app/(custom-layout)/auth/verify/page.tsx](<src/app/(custom-layout)/auth/verify/page.tsx>); ещё 3 |
| [auth/components/PanelContainer.tsx](<src/features/auth/components/PanelContainer.tsx>); `PanelContainer` | Общая оболочка панели авторизации. | `children`; используется несколькими панелями auth. | [features/auth/panels/core/Login.tsx](<src/features/auth/panels/core/Login.tsx>); [features/auth/panels/core/ProfileChoose.tsx](<src/features/auth/panels/core/ProfileChoose.tsx>); ещё 5 |
| [auth/components/ui/Error.tsx](<src/features/auth/components/ui/Error.tsx>); `ErrorBlock` | Текст ошибки формы авторизации. | Default `ErrorBlock`: styled `Typography`, `TypographyProps`. | [features/auth/panels/core/Login.tsx](<src/features/auth/panels/core/Login.tsx>); [features/auth/panels/utils/Forgot.tsx](<src/features/auth/panels/utils/Forgot.tsx>); ещё 2 |
| [auth/components/ui/FormContainer.tsx](<src/features/auth/components/ui/FormContainer.tsx>); `FormContainer` | Вертикальный контейнер элементов auth-формы. | Styled `Box`: `BoxProps`; сам не отправляет форму. | [features/auth/panels/core/Login.tsx](<src/features/auth/panels/core/Login.tsx>); [features/auth/panels/core/ProfileChoose.tsx](<src/features/auth/panels/core/ProfileChoose.tsx>); ещё 5 |
| [auth/components/ui/Header.tsx](<src/features/auth/components/ui/Header.tsx>); `Header` | Заголовок auth-панели с дополнительным элементом слева. | `label`, `startAdornment?`; исходный контракт — `HeaderProps`. | [features/auth/panels/core/Login.tsx](<src/features/auth/panels/core/Login.tsx>); [features/auth/panels/core/ProfileChoose.tsx](<src/features/auth/panels/core/ProfileChoose.tsx>); ещё 5 |
| [auth/components/ui/Input.tsx](<src/features/auth/components/ui/Input.tsx>); `Input` | Базовое текстовое поле в auth-панелях. | Default `Input`: styled `TextField`, `TextFieldProps`. | [features/auth/components/ui/PasswordInput.tsx](<src/features/auth/components/ui/PasswordInput.tsx>); [features/auth/panels/core/Login.tsx](<src/features/auth/panels/core/Login.tsx>); ещё 3 |
| [auth/components/ui/PasswordInput.tsx](<src/features/auth/components/ui/PasswordInput.tsx>); `PasswordInput` | Ввод пароля в регистрации, входе и восстановлении. | `OutlinedInputProps` + `helperText?`; `label` по умолчанию «Пароль». | [features/auth/panels/core/Login.tsx](<src/features/auth/panels/core/Login.tsx>); [features/auth/panels/core/Register.tsx](<src/features/auth/panels/core/Register.tsx>); ещё 1 |
| [auth/components/ui/TextButton.tsx](<src/features/auth/components/ui/TextButton.tsx>); `TextButton` | Текстовое действие перехода между auth-панелями. | `ButtonProps`, включая `sx`. | [features/auth/panels/core/Login.tsx](<src/features/auth/panels/core/Login.tsx>); [features/auth/panels/core/Register.tsx](<src/features/auth/panels/core/Register.tsx>); ещё 1 |

### Каталог

| Исходник и экспорты | Когда использовать | Контракт и контекст | Примеры |
| --- | --- | --- | --- |
| [catalog/components/Filters.tsx](<src/features/catalog/components/Filters.tsx>); `Filters` | Общий набор фильтров каталога для разных вариантов экрана. | Props нет; требует каталогового контекста и состояния. | [features/catalog/components/SearchResults.tsx](<src/features/catalog/components/SearchResults.tsx>); [features/catalog/pages/CatalogPageDesktop.tsx](<src/features/catalog/pages/CatalogPageDesktop.tsx>); ещё 1 |
| [catalog/components/MangaResults.tsx](<src/features/catalog/components/MangaResults.tsx>); `MangaResults` | Результаты поиска манги с карточками и предпросмотром. | `sx?`; данные и действия берёт из каталогового/поискового окружения, это не универсальный список произвольных данных. | [features/catalog/components/SearchResults.tsx](<src/features/catalog/components/SearchResults.tsx>); [features/catalog/pages/CatalogPageMobile.tsx](<src/features/catalog/pages/CatalogPageMobile.tsx>) |
| [catalog/components/SearchResults.tsx](<src/features/catalog/components/SearchResults.tsx>); `Topics`, `SearchResults` | Сборка результатов и тематик каталога. | `SearchResults` и `Topics`; используют состояние текущего каталога. | [features/catalog/pages/CatalogPageDesktop.tsx](<src/features/catalog/pages/CatalogPageDesktop.tsx>); [features/catalog/pages/CatalogPageMobile.tsx](<src/features/catalog/pages/CatalogPageMobile.tsx>) |

### Главы и переводы

| Исходник и экспорты | Когда использовать | Контракт и контекст | Примеры |
| --- | --- | --- | --- |
| [chapter/components/ChaptersTabs.tsx](<src/features/chapter/components/ChaptersTabs.tsx>); `TranslationTabs`, `TranslationTab`, `ChaptersTabPanel`, `ChaptersList`, `ChaptersListHeader` | Один набор вкладок переводов и списка глав для страницы манги и панели читалки. | `TranslationTabs`, `TranslationTab`, `ChaptersTabPanel`, `ChaptersList`, `ChaptersListHeader`; нужны ID переводов/панелей, `chapters`, обработчики выбора, подписки и сортировки. | [features/manga/components/ChapterSection.tsx](<src/features/manga/components/ChapterSection.tsx>); [features/reader/components/ReaderChaptersPanel.tsx](<src/features/reader/components/ReaderChaptersPanel.tsx>) |

### Коллекции

| Исходник и экспорты | Когда использовать | Контракт и контекст | Примеры |
| --- | --- | --- | --- |
| [collection/components/AddMangaDialog.tsx](<src/features/collection/components/AddMangaDialog.tsx>); `AddMangaDialog` | Добавление выбранной манги в конкретную коллекцию. | `open`, `onClose`, `context: { collectionID }`; отличается от глобального диалога выбора коллекций по `mangaId`. | [features/collection/pages/CollectionPageDesktop.tsx](<src/features/collection/pages/CollectionPageDesktop.tsx>); [features/collection/pages/CollectionPageMobile.tsx](<src/features/collection/pages/CollectionPageMobile.tsx>) |
| [collection/components/Author.tsx](<src/features/collection/components/Author.tsx>); `Author` | Общий блок автора коллекции. | `author: Profile`; не читает автора из глобального UI. | [features/collection/pages/CollectionPageDesktop.tsx](<src/features/collection/pages/CollectionPageDesktop.tsx>); [features/collection/pages/CollectionPageMobile.tsx](<src/features/collection/pages/CollectionPageMobile.tsx>) |
| [collection/components/CollectionBlock.tsx](<src/features/collection/components/CollectionBlock.tsx>); `CollectionBlock` | Карточка коллекции для списков и слайдера главной. | `collection: Collection` с `id`, `name`, `preview`, `manga_count`; создаёт ссылку на коллекцию. | [features/collection/index.ts](<src/features/collection/index.ts>); [features/home/components/sliders/collections-list/CollectionsList.tsx](<src/features/home/components/sliders/collections-list/CollectionsList.tsx>) |
| [collection/components/CollectionBlockSkeleton.tsx](<src/features/collection/components/CollectionBlockSkeleton.tsx>); `CollectionBlockSkeleton` | Скелетон карточки коллекции на время загрузки. | Props нет; высота 210 px соответствует `CollectionBlock`. В списках используй `range(count).map(...)`. | [features/home/components/sliders/collections-list/CollectionsList.tsx](<src/features/home/components/sliders/collections-list/CollectionsList.tsx>) |
| [collection/components/EditDialog.tsx](<src/features/collection/components/EditDialog.tsx>); `EditFormSchema`, `EditDialog` | Изменение данных существующей коллекции. | `collection`, `open`, `onClose`, `onUpdate?`; экспортируется тип формы `EditFormSchema`. | [features/collection/components/CollectionMobileOptions.tsx](<src/features/collection/components/CollectionMobileOptions.tsx>); [features/collection/pages/CollectionPageDesktop.tsx](<src/features/collection/pages/CollectionPageDesktop.tsx>) |
| [collection/components/MangaAddRemoveDialog.tsx](<src/features/collection/components/MangaAddRemoveDialog.tsx>); `MangaAddRemoveDialog` | Глобальный выбор коллекций, в которые входит манга. | `open`, `onClose`, `context` по `CollectionDialogProps`; стандартный запуск — `openCollectionDialog({ mangaId })`. | [app/_components/UI.tsx](<src/app/_components/UI.tsx>); [features/collection/index.ts](<src/features/collection/index.ts>) |
| [collection/components/ui/ActionsContainer.tsx](<src/features/collection/components/ui/ActionsContainer.tsx>); `ActionsContainer` | Общий контейнер действий коллекции для desktop/mobile. | `children`, `sx?`; не выполняет запросы сам. | [features/collection/pages/CollectionPageDesktop.tsx](<src/features/collection/pages/CollectionPageDesktop.tsx>); [features/collection/pages/CollectionPageMobile.tsx](<src/features/collection/pages/CollectionPageMobile.tsx>) |
| [collection/components/ui/CollectionsList.tsx](<src/features/collection/components/ui/CollectionsList.tsx>); `CollectionsList` | Список переданных коллекций на странице активного профиля. | `collections: Collection[]`, `sx?`. | [features/collection/pages/AuthProfileCollectionsPageDesktop.tsx](<src/features/collection/pages/AuthProfileCollectionsPageDesktop.tsx>); [features/collection/pages/AuthProfileCollectionsPageMobile.tsx](<src/features/collection/pages/AuthProfileCollectionsPageMobile.tsx>) |
| [collection/components/ui/MangaList.tsx](<src/features/collection/components/ui/MangaList.tsx>); `MangaList` | Список переданной манги внутри коллекции. | `manga: MangaShort[]`; не путать со слайдером `home/manga-list`. | [features/collection/pages/CollectionPageDesktop.tsx](<src/features/collection/pages/CollectionPageDesktop.tsx>); [features/collection/pages/CollectionPageMobile.tsx](<src/features/collection/pages/CollectionPageMobile.tsx>) |
| [collection/components/ui/PrivacyLabel.tsx](<src/features/collection/components/ui/PrivacyLabel.tsx>); `PrivacyLabel` | Подпись уровня доступа коллекции. | `privacy: Privacy`, `sx?`. | [features/collection/pages/CollectionPageDesktop.tsx](<src/features/collection/pages/CollectionPageDesktop.tsx>); [features/collection/pages/CollectionPageMobile.tsx](<src/features/collection/pages/CollectionPageMobile.tsx>) |

### Комментарии

| Исходник и экспорты | Когда использовать | Контракт и контекст | Примеры |
| --- | --- | --- | --- |
| [comment/components/CommentItem.tsx](<src/features/comment/components/CommentItem.tsx>); `CommentItemProps`, `CommentItem` | Карточка комментария в дереве обсуждения. | `commentId`, `depth`, опции ввода ответа и `parentId`; данные комментария должны быть в комментарийном Redux-состоянии. | [features/comment/components/DiscussionComment.tsx](<src/features/comment/components/DiscussionComment.tsx>); [features/comment/components/SubthreadComment.tsx](<src/features/comment/components/SubthreadComment.tsx>); ещё 2 |
| [comment/components/CommentsList.tsx](<src/features/comment/components/CommentsList.tsx>); `CommentsListProps`, `CommentsList` | Общий список с догрузкой комментариев. | `commentsLength`, `hasMore`, `onNext`, `children`, `BoxProps`; догрузка через IntersectionObserver учитывает видимость внутри scroll-контейнеров, строковые ID не требуются. | [features/comment/components/CommentsPanel.tsx](<src/features/comment/components/CommentsPanel.tsx>); [features/manga/components/desktop/CommentSection.tsx](<src/features/manga/components/desktop/CommentSection.tsx>); ещё 1 |
| [comment/components/CommentsPanel.tsx](<src/features/comment/components/CommentsPanel.tsx>); `CommentsPanelProps`, `CommentsPanel` | Обсуждение в нижней панели манги, поста или читалки. | `open`, `commentsIds`, `hasMore`, `onLoad`, `onSendComment`, `onOpen`, `onClose`, состояния загрузки/ошибки и retry. | [features/manga/components/mobile/CommentsPreview.tsx](<src/features/manga/components/mobile/CommentsPreview.tsx>); [features/post/components/PostComments.tsx](<src/features/post/components/PostComments.tsx>); ещё 1 |
| [comment/components/PreviewComment.tsx](<src/features/comment/components/PreviewComment.tsx>); `PreviewComment` | Краткий предпросмотр комментария под мангой или страницей читалки. | `commentId`; загруженные данные читаются по ID. | [features/manga/components/mobile/CommentsPreview.tsx](<src/features/manga/components/mobile/CommentsPreview.tsx>); [features/reader/components/comments/CommentsPreview.tsx](<src/features/reader/components/comments/CommentsPreview.tsx>) |
| [comment/components/ThreadComment.tsx](<src/features/comment/components/ThreadComment.tsx>); `ThreadComment` | Корневой поток обсуждения вместе с ответами. | `threadId`, `disableReplyInput?`; требуется состояние комментариев. | [features/comment/components/CommentsPanel.tsx](<src/features/comment/components/CommentsPanel.tsx>); [features/manga/components/desktop/CommentSection.tsx](<src/features/manga/components/desktop/CommentSection.tsx>); ещё 1 |
| [comment/components/ui/CommentInput.tsx](<src/features/comment/components/ui/CommentInput.tsx>); `CommentInput` | Авторизованный ввод комментария и ответа, также основа ввода поста. | `onSend`, `onClose?`, `pending`, `maxLength`, `size` и props исходного типа; лимиты комментария и поста задаются вызывающим кодом. | [features/comment/components/CommentItem.tsx](<src/features/comment/components/CommentItem.tsx>); [features/comment/components/CommentsPanel.tsx](<src/features/comment/components/CommentsPanel.tsx>); ещё 5 |
| [comment/components/ui/CommentLeaveLine.tsx](<src/features/comment/components/ui/CommentLeaveLine.tsx>); `CommentLeaveLine` | Линия связи вложенных ответов. | Styled `Box` с `depth` и `isLast`; эти props не передаются в DOM. | [features/comment/components/DiscussionComment.tsx](<src/features/comment/components/DiscussionComment.tsx>); [features/comment/components/SubthreadComment.tsx](<src/features/comment/components/SubthreadComment.tsx>) |
| [comment/components/ui/CommentMoreButton.tsx](<src/features/comment/components/ui/CommentMoreButton.tsx>); `MoreButtonState`, `CommentMoreButton` | Показать/скрыть ответы и догрузить часть ветки. | `depth`, `repliesCount`, `state: MoreButtonState`, `onShow?`, `onHidden?`, `onMore?`; enum также используется состоянием комментариев. | [features/comment/components/SubthreadComment.tsx](<src/features/comment/components/SubthreadComment.tsx>); [features/comment/components/ThreadComment.tsx](<src/features/comment/components/ThreadComment.tsx>); ещё 2 |
| [comment/components/ui/CommentReplies.tsx](<src/features/comment/components/ui/CommentReplies.tsx>); `CommentReplies` | Общий контейнер отступов и линий ветки ответов. | Styled `Box` с `depth`; сам не загружает ответы. | [features/comment/components/SubthreadComment.tsx](<src/features/comment/components/SubthreadComment.tsx>); [features/comment/components/ThreadComment.tsx](<src/features/comment/components/ThreadComment.tsx>) |

### История

| Исходник и экспорты | Когда использовать | Контракт и контекст | Примеры |
| --- | --- | --- | --- |
| [history/components/HistoryList.tsx](<src/features/history/components/HistoryList.tsx>); `HistoryList` | Список истории чтения для обоих вариантов страницы. | Props нет; использует состояние раздела history. | [features/history/pages/HistoryPageDesktop.tsx](<src/features/history/pages/HistoryPageDesktop.tsx>); [features/history/pages/HistoryPageMobile.tsx](<src/features/history/pages/HistoryPageMobile.tsx>) |
| [history/components/HistoryOptions.tsx](<src/features/history/components/HistoryOptions.tsx>); `HistoryOptions` | Общие действия над историей чтения. | Props нет; использует состояние и операции раздела history. | [features/history/pages/HistoryPageDesktop.tsx](<src/features/history/pages/HistoryPageDesktop.tsx>); [features/history/pages/HistoryPageMobile.tsx](<src/features/history/pages/HistoryPageMobile.tsx>) |

### Главная и карусели

| Исходник и экспорты | Когда использовать | Контракт и контекст | Примеры |
| --- | --- | --- | --- |
| [home/components/HomeBlock.tsx](<src/features/home/components/HomeBlock.tsx>); `HomeBlock` | Отрисовка блока карты главной и запуск ленивой загрузки при пересечении viewport. | `item: HomeMapItem`, `onLoad`; тип выбирает конкретный слайдер, hash связывает его с home-state. | [features/home/pages/HomePageDesktop.tsx](<src/features/home/pages/HomePageDesktop.tsx>); [features/home/pages/HomePageMobile.tsx](<src/features/home/pages/HomePageMobile.tsx>) |
| [home/components/ui/MangaCarousel.tsx](<src/features/home/components/ui/MangaCarousel.tsx>); `MangaCarousel` | Общая вертикальная оболочка заголовка и содержимого слайдера. | `children`; применяется к манге, коллекциям, постам и прогрессу чтения. | [features/home/components/sliders/collections-list/CollectionsList.tsx](<src/features/home/components/sliders/collections-list/CollectionsList.tsx>); [features/home/components/sliders/manga-list/MangaList.tsx](<src/features/home/components/sliders/manga-list/MangaList.tsx>); ещё 2 |
| [home/components/ui/MangaCarouselList.tsx](<src/features/home/components/ui/MangaCarouselList.tsx>); `MangaCarouselList` | Swiper-лента для разных типов карточек главной. | `prevButtonRef`, `nextButtonRef`, `children`, `breakpoints?`; refs должны совпадать с переданными заголовку. По умолчанию размеры рассчитаны на мангу. | [features/home/components/sliders/collections-list/CollectionsList.tsx](<src/features/home/components/sliders/collections-list/CollectionsList.tsx>); [features/home/components/sliders/manga-list/MangaList.tsx](<src/features/home/components/sliders/manga-list/MangaList.tsx>); ещё 1 |
| [home/components/ui/MangaCarouselTitle.tsx](<src/features/home/components/ui/MangaCarouselTitle.tsx>); `MangaCarouselTitle` | Заголовок с кнопками прокрутки слайдера. | `children`, `prevButtonRef`, `nextButtonRef`; только отображает управление, сами слайды строит список. | [features/home/components/sliders/collections-list/CollectionsList.tsx](<src/features/home/components/sliders/collections-list/CollectionsList.tsx>); [features/home/components/sliders/manga-list/MangaList.tsx](<src/features/home/components/sliders/manga-list/MangaList.tsx>); ещё 2 |

### Карточки и поля манги

| Исходник и экспорты | Когда использовать | Контракт и контекст | Примеры |
| --- | --- | --- | --- |
| [manga/components/ChapterSection.tsx](<src/features/manga/components/ChapterSection.tsx>); `ChaptersSection` | Раздел переводов и глав на странице манги. | Props нет; зависит от текущей manga-page и переводов в состоянии. | [features/manga/components/mobile/MobileSections.tsx](<src/features/manga/components/mobile/MobileSections.tsx>); [features/manga/pages/MangaDesktopPage.tsx](<src/features/manga/pages/MangaDesktopPage.tsx>) |
| [manga/components/MangaItem.tsx](<src/features/manga/components/MangaItem.tsx>); `MangaItemProps`, `MangaItemSquareSkeleton`, `MangaItemSquare`, `MangaItem` | Общие карточки манги для каталога, коллекции, главной и похожих элементов интерфейса. | `MangaItemSquare` получает `manga` и adornment/sx; `MangaItem` дополнительно принимает `form: "square" \| "rectangle"`; есть `MangaItemSquareSkeleton`. | [features/catalog/components/MangaResults.tsx](<src/features/catalog/components/MangaResults.tsx>); [features/collection/components/ui/MangaList.tsx](<src/features/collection/components/ui/MangaList.tsx>); ещё 2 |
| [manga/components/ReadingButton.tsx](<src/features/manga/components/ReadingButton.tsx>); `ReadingButton` | Начать или продолжить чтение текущей манги. | Props нет; использует текущую мангу, прогресс и навигацию. Для другой манги сначала требуется соответствующее состояние страницы. | [features/manga/pages/MangaDesktopPage.tsx](<src/features/manga/pages/MangaDesktopPage.tsx>); [features/manga/pages/MangaMobilePage.tsx](<src/features/manga/pages/MangaMobilePage.tsx>) |
| [manga/components/SimilarManga.tsx](<src/features/manga/components/SimilarManga.tsx>); `SimilarManga` | Раздел похожей манги на desktop/mobile. | Props нет; читает текущую мангу и запускает загрузку похожих через `fetchSimilar`. | [features/manga/components/mobile/MobileSections.tsx](<src/features/manga/components/mobile/MobileSections.tsx>); [features/manga/pages/MangaDesktopPage.tsx](<src/features/manga/pages/MangaDesktopPage.tsx>) |
| [manga/components/ui/Description.tsx](<src/features/manga/components/ui/Description.tsx>); `DescriptionText`, `Description` | Описание с раскрытием длинного текста. | `description`, `boxProps?`; отдельно экспортируется `DescriptionText` для оформления текста. | [features/catalog/components/MangaResults.tsx](<src/features/catalog/components/MangaResults.tsx>); [features/manga/components/mobile/MobileSections.tsx](<src/features/manga/components/mobile/MobileSections.tsx>); ещё 2 |
| [manga/components/ui/Genres.tsx](<src/features/manga/components/ui/Genres.tsx>); `GenresContainer`, `Genres` | Жанры как ссылки на фильтр каталога. | `genres: Genre[]`, `boxProps?`; `GenresContainer` — общий flex-контейнер. | [features/catalog/components/MangaResults.tsx](<src/features/catalog/components/MangaResults.tsx>); [features/manga/components/mobile/MobileSections.tsx](<src/features/manga/components/mobile/MobileSections.tsx>); ещё 2 |
| [manga/components/ui/Metadata.tsx](<src/features/manga/components/ui/Metadata.tsx>); `Metadata` | Компактные сведения о типе, годе и статусе манги. | Передаваемые поля метаданных; допускаются nullable-значения API, а не только заполненные справочники. | [features/catalog/components/MangaResults.tsx](<src/features/catalog/components/MangaResults.tsx>); [features/manga/pages/MangaDesktopPage.tsx](<src/features/manga/pages/MangaDesktopPage.tsx>); ещё 1 |
| [manga/components/ui/NameTranslations.tsx](<src/features/manga/components/ui/NameTranslations.tsx>); `NameTranslations` | Альтернативные названия в сведениях о манге. | Передаваемый список переводов названия; полный тип props находится в исходнике. | [features/catalog/components/MangaResults.tsx](<src/features/catalog/components/MangaResults.tsx>); [features/manga/components/mobile/MobileSections.tsx](<src/features/manga/components/mobile/MobileSections.tsx>); ещё 1 |
| [manga/components/ui/Poster.tsx](<src/features/manga/components/ui/Poster.tsx>); `PosterProps`, `Poster` | Единый постер 2:3 с заглушкой, если изображения нет. | `src?`, `width?: string \| number`, `sizes?`, `style?`; фиксированная ширина и адаптивный контейнер выбирают разные режимы `next/image`. | [components/MangaSelectWithSearch.tsx](<src/components/MangaSelectWithSearch.tsx>); [components/edit/MultipleFilesInput.tsx](<src/components/edit/MultipleFilesInput.tsx>); ещё 16 |
| [manga/components/ui/Stats.tsx](<src/features/manga/components/ui/Stats.tsx>); `StatsOption`, `Stats` | Счётчики просмотров и сохранений в карточке или странице манги. | `Stats`: `views`, `saves`, `size`, `sx`, `boxProps`; `StatsOption` — один счётчик с `icon`, `label`, `loading`. | [features/catalog/components/MangaResults.tsx](<src/features/catalog/components/MangaResults.tsx>); [features/manga/components/skeleton/StatsSkeleton.tsx](<src/features/manga/components/skeleton/StatsSkeleton.tsx>); ещё 2 |
| [manga/forms/components/MangaAdult.tsx](<src/features/manga/forms/components/MangaAdult.tsx>); `MangaAdult` | Поле возрастного ограничения в формах манги. | `SelectProps`, `allowEmpty?`; справочные значения приходят из общего состояния. | [features/admin/forms/CreateMangaForm.tsx](<src/features/admin/forms/CreateMangaForm.tsx>); [features/manga/forms/Update.tsx](<src/features/manga/forms/Update.tsx>); ещё 2 |
| [manga/forms/components/MangaDescription.tsx](<src/features/manga/forms/components/MangaDescription.tsx>); `MangaDescription` | Поле описания манги. | `TextFieldProps`; значение и сохранение контролирует форма. | [features/admin/forms/CreateMangaForm.tsx](<src/features/admin/forms/CreateMangaForm.tsx>); [features/manga/forms/Update.tsx](<src/features/manga/forms/Update.tsx>); ещё 2 |
| [manga/forms/components/MangaGenres.tsx](<src/features/manga/forms/components/MangaGenres.tsx>); `MangaGenres` | Множественный выбор жанров. | `SelectProps`, `onChange(value: string[])`; данные жанров относятся к справочникам. | [features/admin/forms/CreateMangaForm.tsx](<src/features/admin/forms/CreateMangaForm.tsx>); [features/manga/forms/Update.tsx](<src/features/manga/forms/Update.tsx>); ещё 2 |
| [manga/forms/components/MangaName.tsx](<src/features/manga/forms/components/MangaName.tsx>); `MangaName` | Поле основного названия манги. | `TextFieldProps`, включая `value`, `error`, `helperText`. | [features/admin/forms/CreateMangaForm.tsx](<src/features/admin/forms/CreateMangaForm.tsx>); [features/manga/forms/Update.tsx](<src/features/manga/forms/Update.tsx>); ещё 2 |
| [manga/forms/components/MangaNameTranslations.tsx](<src/features/manga/forms/components/MangaNameTranslations.tsx>); `MangaNameTranslations` | Редактирование альтернативных названий по языкам. | `value: { name, lang_id }[]`, `onChange`; не путай `lang_id` этого поля с форматами отдельных API DTO. | [features/admin/forms/CreateMangaForm.tsx](<src/features/admin/forms/CreateMangaForm.tsx>); [features/manga/forms/Update.tsx](<src/features/manga/forms/Update.tsx>); ещё 1 |
| [manga/forms/components/MangaSlug.tsx](<src/features/manga/forms/components/MangaSlug.tsx>); `validateSlug`, `MangaSlug` | Поле slug и индикатор проверки доступности. | `MangaSlugProps`, в том числе `slugChecking`, `showAvailability`; также экспортируется `validateSlug`. Новые вызовы бизнес-API оформляются через thunk. | [features/admin/forms/CreateMangaForm.tsx](<src/features/admin/forms/CreateMangaForm.tsx>); [features/manga/forms/Update.tsx](<src/features/manga/forms/Update.tsx>); ещё 1 |
| [manga/forms/components/MangaStatus.tsx](<src/features/manga/forms/components/MangaStatus.tsx>); `MangaStatus` | Выбор статуса выпуска манги. | `SelectProps`; зависит от справочников MetaProvider. | [features/admin/forms/CreateMangaForm.tsx](<src/features/admin/forms/CreateMangaForm.tsx>); [features/manga/forms/Update.tsx](<src/features/manga/forms/Update.tsx>); ещё 2 |
| [manga/forms/components/MangaType.tsx](<src/features/manga/forms/components/MangaType.tsx>); `MangaType` | Выбор типа манги. | `SelectProps`; зависит от справочников MetaProvider. | [features/admin/forms/CreateMangaForm.tsx](<src/features/admin/forms/CreateMangaForm.tsx>); [features/manga/forms/Update.tsx](<src/features/manga/forms/Update.tsx>); ещё 2 |
| [manga/forms/components/MangaYear.tsx](<src/features/manga/forms/components/MangaYear.tsx>); `MangaYear` | Поле года выпуска с преобразованием значения формы. | `value`, `onChange` и остальные `MangaYearProps`. | [features/admin/forms/CreateMangaForm.tsx](<src/features/admin/forms/CreateMangaForm.tsx>); [features/manga/forms/Update.tsx](<src/features/manga/forms/Update.tsx>); ещё 2 |

### Уведомления

| Исходник и экспорты | Когда использовать | Контракт и контекст | Примеры |
| --- | --- | --- | --- |
| [notifications/components/NotificationContent.tsx](<src/features/notifications/components/NotificationContent.tsx>); `NotificationContent`, `UnreadNotificationIndicator` | Общее содержимое уведомления для строки страницы и меню. | `notification`, `title`, `content?`; `UnreadNotificationIndicator` использует данные уведомления. | [features/notifications/components/NotificationItem.tsx](<src/features/notifications/components/NotificationItem.tsx>); [features/notifications/components/NotificationMenuItem.tsx](<src/features/notifications/components/NotificationMenuItem.tsx>) |

### Посты

| Исходник и экспорты | Когда использовать | Контракт и контекст | Примеры |
| --- | --- | --- | --- |
| [post/components/PostActions.tsx](<src/features/post/components/PostActions.tsx>); `PostActionsProps`, `PostActions` | Кнопки голосования и комментариев в карточке и обсуждении поста. | `userVote`, `likesCount`, `voting?`, `commentsCount?`, `commentsOpen?`, `onVoteUp`, `onVoteDown`, `onOpenComments?`; кнопка комментариев появляется при наличии обработчика. | [features/post/components/PostDiscussion.tsx](<src/features/post/components/PostDiscussion.tsx>); [features/post/components/PostCard.tsx](<src/features/post/components/PostCard.tsx>) |
| [post/components/PostDiscussion.tsx](<src/features/post/components/PostDiscussion.tsx>); `PostDiscussion` | Открытое обсуждение поста на главной или в профиле. | `postId`, `onClose`; читает пост из Redux, на mobile отдаёт управление `PostComments`, на desktop показывает Dialog. | [features/home/components/sliders/posts-list/PostsList.tsx](<src/features/home/components/sliders/posts-list/PostsList.tsx>); [features/profile/components/Posts.tsx](<src/features/profile/components/Posts.tsx>) |
| [post/components/PostOptions.tsx](<src/features/post/components/PostOptions.tsx>); `PostOptions` | Меню разрешённых действий над постом и подтверждение удаления. | `postId`; права берутся из post-state, удаление выполняется существующим thunk. | [features/post/components/PostDiscussion.tsx](<src/features/post/components/PostDiscussion.tsx>); [features/post/components/PostCard.tsx](<src/features/post/components/PostCard.tsx>) |
| [post/components/PostCard.tsx](<src/features/post/components/PostCard.tsx>); `PostCard` | Карточка поста для профиля и слайдера главной. | `postId`, `variant?: PaperProps["variant"]` (по умолчанию `"elevation"`), `commentsOpen?`, `onOpenComments?`; получает данные и context по ID из `posts.feed.entities`, а не из props. В профиле используется `variant="outlined"`, на главной — значение по умолчанию. | [features/home/components/sliders/posts-list/PostsList.tsx](<src/features/home/components/sliders/posts-list/PostsList.tsx>); [features/profile/components/Posts.tsx](<src/features/profile/components/Posts.tsx>) |
| [post/components/PostSkeleton.tsx](<src/features/post/components/PostSkeleton.tsx>); `PostSkeleton` | Скелетон карточки поста на время загрузки. | `variant?: PaperProps["variant"]` (по умолчанию `"elevation"`); повторяет автора, текст и действия карточки. В списках используй `range(count).map(...)`. | [features/home/components/sliders/posts-list/PostsList.tsx](<src/features/home/components/sliders/posts-list/PostsList.tsx>) |

### Профиль

| Исходник и экспорты | Когда использовать | Контракт и контекст | Примеры |
| --- | --- | --- | --- |
| [profile/components/Collections.tsx](<src/features/profile/components/Collections.tsx>); `Collections` | Раздел коллекций текущего профиля на desktop/mobile. | Props нет; использует контекст открытого профиля. | [features/profile/pages/ProfileDesktopPage.tsx](<src/features/profile/pages/ProfileDesktopPage.tsx>); [features/profile/pages/ProfileMobilePage.tsx](<src/features/profile/pages/ProfileMobilePage.tsx>) |
| [profile/components/LinkImage.tsx](<src/features/profile/components/LinkImage.tsx>); `LinkImage` | Иконка внешней ссылки профиля с обработкой отсутствующего изображения. | `link` + `ImgHTMLAttributes<HTMLImageElement>`, `width`, `height`, `alt`; это элемент ссылки профиля, не произвольный постер. | [features/profile/components/ProfileInfoModal.tsx](<src/features/profile/components/ProfileInfoModal.tsx>); [features/profile/components/ProfileLink.tsx](<src/features/profile/components/ProfileLink.tsx>) |
| [profile/components/Posts.tsx](<src/features/profile/components/Posts.tsx>); `Posts` | Лента постов текущего профиля для двух вариантов страницы. | Props нет; использует профильный контекст, post-state и общие карточки/обсуждение. | [features/profile/pages/ProfileDesktopPage.tsx](<src/features/profile/pages/ProfileDesktopPage.tsx>); [features/profile/pages/ProfileMobilePage.tsx](<src/features/profile/pages/ProfileMobilePage.tsx>) |
| [profile/components/ProfileCover.tsx](<src/features/profile/components/ProfileCover.tsx>); `ProfileCover` | Обложка профиля на странице и в форме её редактирования. | `src?: string \| null`, `imageAlt?`, `children`, `sx`, `PaperProps`. | [features/profile/forms/inputs/ProfileCoverInput.tsx](<src/features/profile/forms/inputs/ProfileCoverInput.tsx>); [features/profile/pages/ProfileDesktopPage.tsx](<src/features/profile/pages/ProfileDesktopPage.tsx>); ещё 1 |
| [profile/components/ProfileInfoModal.tsx](<src/features/profile/components/ProfileInfoModal.tsx>); `ProfileInfoModal` | Дополнительные сведения текущего профиля. | Props нет; состояние открытия и данные связаны с профильным разделом. | [features/profile/pages/ProfileDesktopPage.tsx](<src/features/profile/pages/ProfileDesktopPage.tsx>); [features/profile/pages/ProfileMobilePage.tsx](<src/features/profile/pages/ProfileMobilePage.tsx>) |
| [profile/components/ProfileLink.tsx](<src/features/profile/components/ProfileLink.tsx>); `LinkBlock` | Пункт внешней ссылки профиля с иконкой. | Default-экспорт называется `LinkBlock`; `link: LinkType`. | [features/profile/pages/ProfileDesktopPage.tsx](<src/features/profile/pages/ProfileDesktopPage.tsx>); [features/profile/pages/ProfileMobilePage.tsx](<src/features/profile/pages/ProfileMobilePage.tsx>) |
| [profile/components/ShowMore.tsx](<src/features/profile/components/ShowMore.tsx>); `ShowMore` | Кнопка показа дополнительных сведений профиля. | `onClick`; владелец страницы управляет тем, что раскрывается. | [features/profile/pages/ProfileDesktopPage.tsx](<src/features/profile/pages/ProfileDesktopPage.tsx>); [features/profile/pages/ProfileMobilePage.tsx](<src/features/profile/pages/ProfileMobilePage.tsx>) |

### Настройки профиля

| Исходник и экспорты | Когда использовать | Контракт и контекст | Примеры |
| --- | --- | --- | --- |
| [profile-settings/components/ProfileSettingsBackLink.tsx](<src/features/profile-settings/components/ProfileSettingsBackLink.tsx>); `ProfileSettingsBackLink` | Уход из настроек с подтверждением несохранённых изменений. | `isDirty`; переиспользуется формами настроек профиля и уведомлений. | [features/profile-settings/pages/MobileNotificationSettingsPage.tsx](<src/features/profile-settings/pages/MobileNotificationSettingsPage.tsx>); [features/profile-settings/pages/MobileProfileSettingsPage.tsx](<src/features/profile-settings/pages/MobileProfileSettingsPage.tsx>) |
| [profile-settings/components/ProfileSettingsMenuButton.tsx](<src/features/profile-settings/components/ProfileSettingsMenuButton.tsx>); `profileSettingsNavigationId`, `ProfileSettingsMenuButton` | Кнопка открытия навигации настроек на мобильном экране. | Props нет; action `setProfileSettingsDrawerOpen(true)`, экспорт `profileSettingsNavigationId` для связанного меню. | [app/(default-layout)/me/settings/layout.tsx](<src/app/(default-layout)/me/settings/layout.tsx>); [features/profile-settings/pages/MobileNotificationSettingsPage.tsx](<src/features/profile-settings/pages/MobileNotificationSettingsPage.tsx>); ещё 1 |

### Читалка

| Исходник и экспорты | Когда использовать | Контракт и контекст | Примеры |
| --- | --- | --- | --- |
| [reader/components/AutoplayConfirmation.tsx](<src/features/reader/components/AutoplayConfirmation.tsx>); `AutoplayConfirmation` | Общее управление текущим автоматическим чтением. | `enabled`, `running`, `onPause`, `onResume`, `onStop`; используется в двух направлениях чтения. | [features/reader/readers/horizontal/components/Screen.tsx](<src/features/reader/readers/horizontal/components/Screen.tsx>); [features/reader/readers/vertical/components/Screen.tsx](<src/features/reader/readers/vertical/components/Screen.tsx>) |
| [reader/components/ChapterFooterInner.tsx](<src/features/reader/components/ChapterFooterInner.tsx>); `ChapterFooterInner` | Общее содержимое конца главы. | `chapter: Chapter`; используется оболочками горизонтального и вертикального читателей. | [features/reader/readers/horizontal/components/ChapterFooter.tsx](<src/features/reader/readers/horizontal/components/ChapterFooter.tsx>); [features/reader/readers/vertical/components/ChapterBlock.tsx](<src/features/reader/readers/vertical/components/ChapterBlock.tsx>) |
| [reader/components/NavigationButtons.tsx](<src/features/reader/components/NavigationButtons.tsx>); `NavigationButtonsShadow`, `NavigationButtonsProps`, `NavigationButtons` | Навигация по главам и открытие глав, комментариев, автопрокрутки. | `NavigationButtonsProps`: флаги доступности и callbacks; `NavigationButtonsShadow` — отдельный визуальный слой. | [features/reader/components/KaReader.tsx](<src/features/reader/components/KaReader.tsx>); [features/reader/readers/horizontal/components/ChapterFooter.tsx](<src/features/reader/readers/horizontal/components/ChapterFooter.tsx>); ещё 1 |
| [reader/components/ReaderPage.tsx](<src/features/reader/components/ReaderPage.tsx>); `ReaderPageProps`, `ReaderPage` | Единая страница изображения для обоих читателей. | `page`, `style`, `disableRender`, `dynamicLightAvailable`, `ref`; использует состояния и окружение reader. | [features/reader/readers/horizontal/components/Screen.tsx](<src/features/reader/readers/horizontal/components/Screen.tsx>); [features/reader/readers/vertical/components/ChapterBlock.tsx](<src/features/reader/readers/vertical/components/ChapterBlock.tsx>) |
| [reader/components/reading-settings/PointerIcon.tsx](<src/features/reader/components/reading-settings/PointerIcon.tsx>); `PointerIcon` | Иконка указателя в предпросмотрах управления читалкой. | `SvgIconProps`; без собственного состояния. | [features/reader/components/reading-settings/ClickPreview.tsx](<src/features/reader/components/reading-settings/ClickPreview.tsx>); [features/reader/components/reading-settings/HorizontalPreview.tsx](<src/features/reader/components/reading-settings/HorizontalPreview.tsx>); ещё 1 |
| [reader/components/ui/OffsetContainer.tsx](<src/features/reader/components/ui/OffsetContainer.tsx>); `OffsetContainer` | Контейнер читателя со сдвигом под боковую панель. | Styled `Box` с `offsetEnabled: boolean`; включённый сдвиг составляет 400 px. | [features/reader/readers/horizontal/components/Screen.tsx](<src/features/reader/readers/horizontal/components/Screen.tsx>); [features/reader/readers/vertical/components/Screen.tsx](<src/features/reader/readers/vertical/components/Screen.tsx>) |

### Поиск

| Исходник и экспорты | Когда использовать | Контракт и контекст | Примеры |
| --- | --- | --- | --- |
| [search/components/SearchInputDesktop.tsx](<src/features/search/components/SearchInputDesktop.tsx>); `SearchInputDesktop` | Desktop-поле поиска в каталоге и глобальном окне. | `FormControlProps`; требуется [SearchContext](src/features/search/context/SearchContext.ts). | [features/catalog/pages/CatalogPageDesktop.tsx](<src/features/catalog/pages/CatalogPageDesktop.tsx>); [features/search/components/SearchModal.tsx](<src/features/search/components/SearchModal.tsx>) |
| [search/components/SearchInputMobile.tsx](<src/features/search/components/SearchInputMobile.tsx>); `SearchInputMobileProps`, `SearchInputMobile` | Mobile-поле поиска в каталоге и глобальном окне. | `slotProps` для `formControl`, `box`, `input`; требуется SearchContext. | [features/catalog/pages/CatalogPageMobile.tsx](<src/features/catalog/pages/CatalogPageMobile.tsx>); [features/search/components/SearchModal.tsx](<src/features/search/components/SearchModal.tsx>) |
| [search/components/SearchSectionSelector.tsx](<src/features/search/components/SearchSectionSelector.tsx>); `SearchSectionSelector` | Переключение поиска между мангой и профилями. | `BoxProps` / `sx`; читает `section` и `setSection` из SearchContext. | [features/catalog/pages/CatalogPageDesktop.tsx](<src/features/catalog/pages/CatalogPageDesktop.tsx>); [features/catalog/pages/CatalogPageMobile.tsx](<src/features/catalog/pages/CatalogPageMobile.tsx>) |
| [search/components/ui/SearchList.tsx](<src/features/search/components/ui/SearchList.tsx>); `SearchList`, `SearchList` | Оболочка поисковой выдачи с состояниями пустого запроса, загрузки и догрузки. | `children`, `sx?`, `infinity?`; результаты, `hasMore`, `onNext` и loading берутся из SearchContext. | [features/catalog/components/SearchResults.tsx](<src/features/catalog/components/SearchResults.tsx>); [features/catalog/pages/CatalogPageMobile.tsx](<src/features/catalog/pages/CatalogPageMobile.tsx>); ещё 1 |

### Студия

| Исходник и экспорты | Когда использовать | Контракт и контекст | Примеры |
| --- | --- | --- | --- |
| [studio/components/CreateProfileTranslationDialog.tsx](<src/features/studio/components/CreateProfileTranslationDialog.tsx>); `CreateProfileTranslationDialog` | Создание перевода от профиля из разных разделов студии. | `open`, `onCreate?`, `onClose?`; результат описан типом формы перевода. | [app/(default-layout)/studio/manga/[slug]/translations/PPage.tsx](<src/app/(default-layout)/studio/manga/[slug]/translations/PPage.tsx>); [features/studio/pages/ProfileTranslationsPage.tsx](<src/features/studio/pages/ProfileTranslationsPage.tsx>) |
| [studio/components/List.tsx](<src/features/studio/components/List.tsx>); `StudioList` | Общий вертикальный список сущностей студии. | Default `StudioList`: `StackProps`, в том числе `sx` и `children`. | [app/(default-layout)/studio/manga/[slug]/translations/PPage.tsx](<src/app/(default-layout)/studio/manga/[slug]/translations/PPage.tsx>); [features/studio/pages/ProfileMangaPage.tsx](<src/features/studio/pages/ProfileMangaPage.tsx>); ещё 2 |
| [studio/components/ui/PrivacyStatus.tsx](<src/features/studio/components/ui/PrivacyStatus.tsx>); `StudioPrivacyStatus` | Метка доступа у манги, перевода или главы в студии. | `privacy: Privacy`; отображение, не проверка разрешений. | [features/studio/components/TranslationRow.tsx](<src/features/studio/components/TranslationRow.tsx>); [features/studio/pages/ProfileMangaPage.tsx](<src/features/studio/pages/ProfileMangaPage.tsx>); ещё 2 |
| [studio/components/ui/manga/Background.tsx](<src/features/studio/components/ui/manga/Background.tsx>); `BackgroundInput` | Поле фонового изображения манги в студии и админке. | `value: File \| string \| null`, `onChange(File \| null)`; обёртка `EditImageInput` с профильными параметрами. | [features/admin/forms/CreateMangaForm.tsx](<src/features/admin/forms/CreateMangaForm.tsx>); [features/manga/forms/Update.tsx](<src/features/manga/forms/Update.tsx>); ещё 2 |
| [studio/components/ui/manga/Poster.tsx](<src/features/studio/components/ui/manga/Poster.tsx>); `PosterInput` | Поле постера манги в студии и админке. | `value: File \| string \| null`, `onChange(File \| null)`; подготовка картинки без самостоятельного сохранения сущности. | [features/admin/forms/CreateMangaForm.tsx](<src/features/admin/forms/CreateMangaForm.tsx>); [features/manga/forms/Update.tsx](<src/features/manga/forms/Update.tsx>); ещё 2 |
| [studio/components/ui/manga/PromoBackground.tsx](<src/features/studio/components/ui/manga/PromoBackground.tsx>); `PromoBackgroundInput` | Поле фона промоблока манги. | `value: File \| string \| null`, `onChange(File \| null)`; настройки кадрирования находятся в исходнике. | [features/admin/forms/CreateMangaForm.tsx](<src/features/admin/forms/CreateMangaForm.tsx>); [features/manga/forms/Update.tsx](<src/features/manga/forms/Update.tsx>); ещё 1 |
| [studio/components/ui/manga/PromoLogo.tsx](<src/features/studio/components/ui/manga/PromoLogo.tsx>); `PromoLogoInput` | Поле логотипа промоблока манги. | `value: File \| string \| null`, `onChange(File \| null)`; используется в редакторах промоматериалов. | [features/admin/forms/CreateMangaForm.tsx](<src/features/admin/forms/CreateMangaForm.tsx>); [features/manga/forms/Update.tsx](<src/features/manga/forms/Update.tsx>); ещё 1 |
| [studio/components/ui/manga/PromoName.tsx](<src/features/studio/components/ui/manga/PromoName.tsx>); `PromoNameInput` | Поле графического названия промоблока манги. | `value: File \| string \| null`, `onChange(File \| null)`; не заменяет текстовое поле основного названия. | [features/admin/forms/CreateMangaForm.tsx](<src/features/admin/forms/CreateMangaForm.tsx>); [features/manga/forms/Update.tsx](<src/features/manga/forms/Update.tsx>); ещё 1 |

## Общие провайдеры и меню приложения

Эти файлы находятся вне `src/components`, но формируют окружение повторно используемого UI.

| Исходник | Контракт и сценарий |
| --- | --- |
| [StoreProvider](src/app/_components/StoreProvider.tsx) | `children`; создаёт один store на экземпляр провайдера и подключает React Redux `Provider`. Не создавай store заново при каждом рендере компонента. |
| [MetaProvider](src/app/_components/MetaProvider.tsx) | `meta?: Meta \| null`, `children`; передаёт серверные справочники в Redux для селектов и форм. |
| [AuthProfileProvider](src/app/_components/AuthProfileProvider.tsx) | `profile: AuthProfile \| null`, `children`; передаёт активный профиль сервера в auth-state. |
| [AppProvider](src/app/_components/AppProvider.tsx) | `deviceType: "mobile" \| "desktop"`, `children`; задаёт режим интерфейса. |
| [UI](src/app/_components/UI.tsx) | Props нет; единственный общий контейнер окон, snackbar и поиска в корневом layout. |
| [UserNav](src/app/_components/UserNav.tsx) | Props нет; выбирает навигацию по состоянию активного профиля: `undefined` — ожидание, `null` — гость, объект — авторизованный профиль. |
| [Profile](src/app/_components/userMenu/Profile.tsx) | `profile: AuthProfile`; пункт меню со ссылкой, именем и аватаром. |
| [ThemeSwitch](src/app/_components/userMenu/ThemeSwitch.tsx) | `asButton?`; выбор темы как `MenuItem` или `ListItemButton`. Требует ThemeProvider. |

## Сборка типовых сценариев

### Карточки манги, коллекции и поста

- [MangaItemSquare](src/features/manga/components/MangaItem.tsx) принимает объект `manga`. Для загрузки есть `MangaItemSquareSkeleton`; не подставляй выдуманную мангу вместо skeleton.
- [CollectionBlock](src/features/collection/components/CollectionBlock.tsx) принимает объект `collection`. Поля `preview` и `manga_count` формируются API, карточка только отображает их.
- [PostCard](src/features/post/components/PostCard.tsx) принимает **postId**. До отрисовки данные и контекст прав должны быть в post-state; иначе компонент вернёт `null`.
  Открытие комментариев передаётся через `onOpenComments`; обсуждение показывает [PostDiscussion](src/features/post/components/PostDiscussion.tsx).
- Пример синхронизации блока главной с общим состоянием постов — [loadBlocks](src/features/home/states/home-page/slice.ts) и
  [PostsList главной](src/features/home/components/sliders/posts-list/PostsList.tsx). Не передавай props `post={...}` компоненту, контракт которого предусматривает только `id`.

### Загрузка, ошибка и пустой список

`LoadingBox` показывает loader при `loading`, ошибку с повтором при `error`, иначе `children`.
Успешный пустой ответ должен получить отдельное содержимое в `children`, а не бесконечный loader.
Реальный пример — [PostsList](src/features/post/components/PostsList.tsx).
Для карточек используй соответствующие skeleton: постера, поста или манги; обёртка списка сама не знает их форму.

### Формы редактирования

Макет собирается из `EditLayout` + `EditDrawerContainer`/`EditDrawer` + `EditBody`.
Заголовок и действия — `EditHeader`, `EditHeaderNav`, `EditPageContainer`.
Данные формы передаются в `EditInput.inputProps`, `EditSelect` и специализированные поля.
Для React Hook Form используй `Controller`, как в [UpdateMangaInfoForm](src/features/studio/forms/UpdateMangaInfoForm.tsx).
`Confirmation` помогает подтвердить уход с изменённой формы; пример — [ProfileSettingsBackLink](src/features/profile-settings/components/ProfileSettingsBackLink.tsx).

[EditMultipleFilesInput](src/components/edit/MultipleFilesInput.tsx) меняет локальный массив `EditFile` и показывает `uploadStatuses`;
сетевой upload выполняется вне этого компонента. Связка с загрузчиком — [chapterUploads](src/features/studio/hooks/chapterUploads.ts).
Не путай порядок файлов в форме с порядком завершения сетевых запросов.

### Поиск

Глобальный поиск открывается через `setSearchModalOpen(true)` и [SearchModal](src/features/search/components/SearchModal.tsx).
`SearchInputDesktop`, `SearchInputMobile`, `SearchSectionSelector`, `SearchList` читают
[SearchContext](src/features/search/context/SearchContext.ts), поэтому простое копирование JSX без провайдера не создаст поиск.
Выбор одной манги внутри формы решает [MangaSelectWithSearch](src/components/MangaSelectWithSearch.tsx), а не вся глобальная модальная выдача.

### Комментарии

Основные строительные блоки — `CommentsList`, `ThreadComment`, `CommentItem`, `CommentInput`.
Для мобильного сценария есть `CommentsPanel`. Они работают с ID и состоянием комментариев, а не с независимым произвольным массивом объектов.
Модуль конкретной сущности отвечает за загрузку, ID блока обсуждения, отправку и права.
Потребители, на которые можно ориентироваться: [PostComments](src/features/post/components/PostComments.tsx),
[CommentSection манги](src/features/manga/components/desktop/CommentSection.tsx),
[ReaderCommentsPanel](src/features/reader/components/comments/ReaderCommentsPanel.tsx).

## Ограничения текущих реализаций

- `FileInput` возвращает пустой фрагмент, `MobilePageNavigation.tsx` пуст; это не рабочие строительные блоки.
- У `AppModal` и `OpenGraphMeta` не найдены статические потребители. Наличие файла не означает, что он подключён к интерфейсу.
- `ReportDialog` открывается и показывает форму, но `handleReport` пока не отправляет данные. Открытие диалога не подтверждает создание жалобы.
- `MangaSelectWithSearch` и `SuggestMangaDialog` содержат прямой `clientFetch`. При новом развитии этих сценариев соблюдай правило бизнес-запросов через `createAsyncThunk`.
- `PostersStack.slotProps` присутствует в интерфейсе, но не используется функцией. Не рассчитывай на применение переданных slot props.
- UI-проверки активного профиля и видимости кнопок не заменяют проверки разрешений на сервере.

## Как поддерживать каталог

Перед новым компонентом проверь нужный сценарий в таблицах, затем прочитай исходник и хотя бы одного потребителя.
При изменении публичных props, экспортов или способа открытия глобального окна обнови соответствующую строку и пример здесь.
При появлении нового общего файла в `src/components` добавь его в каталог, даже если он пока не подключён, и отметь статус.
Компонент `features`, который начали использовать в нескольких местах, добавь в предметный раздел с нужным состоянием/контекстом и ссылками на потребителей.
Не переименовывай существующие экспорты только ради единообразия этой документации.
Проверки компонентов строй по [общему руководству тестирования](../docs/testing.md) и [примеру Jest](src/__tests__/example.test.tsx).
