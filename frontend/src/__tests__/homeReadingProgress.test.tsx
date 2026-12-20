import "@testing-library/jest-dom";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { Provider } from "react-redux";
import { ReactNode } from "react";
import { authClientApi } from "@/features/auth/api/client.api";
import ProfileChoose from "@/features/auth/panels/core/ProfileChoose";
import { setAuthProfile } from "@/features/auth/states/auth-profile/auth-profile.slice";
import { homeClientAPI } from "@/features/home/api/client.api";
import ReadingProgress from "@/features/home/components/sliders/progress/ReadingProgress";
import { initializeMap, selectBlockByHash } from "@/features/home/states/home-page/slice";
import { progressClientAPI } from "@/features/progress/api/client.api";
import { makeStore } from "@/lib/state/store";
import { AuthProfile } from "@/types/profile";

jest.mock("swiper/css", () => ({}));
jest.mock("swiper/css/free-mode", () => ({}));
jest.mock("swiper/css/mousewheel", () => ({}));
jest.mock("swiper/css/navigation", () => ({}));
jest.mock("swiper/react", () => ({
    Swiper: ({ children }: { children: ReactNode }) => <>{children}</>,
    SwiperSlide: ({ children }: { children: ReactNode }) => <>{children}</>
}));
jest.mock("@/features/home/components/sliders/progress/ReadingProgressItem", () => ({
    __esModule: true,
    default: ({ progress, onDelete }: { progress: { id: number }, onDelete: () => void }) =>
        <button onClick={onDelete}>Remove bookmark {progress.id}</button>
}));

const hash = "reading-progresses";
const profile = { id: 7, name: "Reader", slug: "reader", avatar: "" } as AuthProfile;
const nextProfile = { ...profile, id: 8 };
type BlocksResponse = Awaited<ReturnType<typeof homeClientAPI.getHomeBlocks>>;

const loadHomeBlocks = jest.spyOn(homeClientAPI, "getHomeBlocks");
const chooseProfile = jest.spyOn(authClientApi, "chooseProfile");
const deleteProgress = jest.spyOn(progressClientAPI, "deleteProgress");

function response(bookmarkId: number) {
    return { data: [[{ id: bookmarkId }]] } as BlocksResponse;
}

function renderProgress(children?: ReactNode) {
    const store = makeStore();
    store.dispatch(initializeMap({ map: [{ hash, type: "reading_progresses", title: "Продолжить чтение" }] }));
    render(
        <Provider store={store}>
            {children}
            <ReadingProgress hash={hash}/>
        </Provider>
    );
    return store;
}

beforeEach(() => {
    jest.resetAllMocks();
});

test("loads reading progress after choosing a profile on the current page", async () => {
    chooseProfile.mockResolvedValue({ data: { success: true } } as never);
    loadHomeBlocks.mockResolvedValue(response(1));
    deleteProgress.mockResolvedValue({ data: null } as never);
    const store = renderProgress(
        <ProfileChoose profiles={[profile]} onBack={jest.fn()} onCreate={jest.fn()}/>
    );

    expect(screen.queryByText("Продолжить чтение")).not.toBeInTheDocument();
    expect(loadHomeBlocks).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Reader" }));
    const bookmark = await screen.findByRole("button", { name: "Remove bookmark 1" });
    expect(loadHomeBlocks).toHaveBeenCalledTimes(1);
    expect(loadHomeBlocks).toHaveBeenCalledWith([hash]);

    await act(async () => { fireEvent.click(bookmark); });
    expect(deleteProgress).toHaveBeenCalledWith(1);
    expect(screen.queryByText("Продолжить чтение")).not.toBeInTheDocument();

    act(() => { store.dispatch(setAuthProfile({ ...profile })); });
    expect(loadHomeBlocks).toHaveBeenCalledTimes(1);
});

test("ignores an earlier response after switching profiles and clears progress on logout", async () => {
    let resolvePrevious!: (value: BlocksResponse) => void;
    loadHomeBlocks.mockReturnValueOnce(new Promise(resolve => { resolvePrevious = resolve; }));
    loadHomeBlocks.mockResolvedValueOnce(response(2));
    const store = renderProgress();

    act(() => { store.dispatch(setAuthProfile(profile)); });
    expect(selectBlockByHash(store.getState(), hash)?.status).toBe("loading");

    act(() => { store.dispatch(setAuthProfile(nextProfile)); });
    await screen.findByRole("button", { name: "Remove bookmark 2" });
    await act(async () => { resolvePrevious(response(1)); });
    expect(screen.queryByRole("button", { name: "Remove bookmark 1" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Remove bookmark 2" })).toBeInTheDocument();
    expect(loadHomeBlocks).toHaveBeenCalledTimes(2);

    act(() => { store.dispatch(setAuthProfile(null)); });
    expect(selectBlockByHash(store.getState(), hash)).toMatchObject({ status: "idle", data: undefined });
    expect(screen.queryByText("Продолжить чтение")).not.toBeInTheDocument();
});
