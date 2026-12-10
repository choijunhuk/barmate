import { lazy, Suspense } from 'react'
import { Routes, Route } from 'react-router-dom'
import Layout from './components/ui/Layout'
import HomePage from './features/home/HomePage'
import { Empty, Loading } from './components/ui/states'

// 라우트 코드 스플리팅 — 홈만 eager(초기 페인트), 나머지는 진입 시 로드
const OnboardingPage = lazy(() => import('./features/onboarding/OnboardingPage'))
const RecommendPage = lazy(() => import('./features/recommendation/RecommendPage'))
const PairingPage = lazy(() => import('./features/pairing/PairingPage'))
const StoresPage = lazy(() => import('./features/stores/StoresPage'))
const NearbyBarsPage = lazy(() => import('./features/nearby/NearbyBarsPage'))
const CellarPage = lazy(() => import('./features/cellar/CellarPage'))
const PartyPage = lazy(() => import('./features/party/PartyPage'))
const GiftPage = lazy(() => import('./features/gift/GiftPage'))
const ScanPage = lazy(() => import('./features/scan/ScanPage'))
const MenuScanPage = lazy(() => import('./features/menu/MenuScanPage'))
const AisleScanPage = lazy(() => import('./features/aisle/AisleScanPage'))
const ChatPage = lazy(() => import('./features/chat/ChatPage'))
const GuidePage = lazy(() => import('./features/guide/GuidePage'))
const SharePage = lazy(() => import('./features/share/SharePage'))
const WineDetailPage = lazy(() => import('./features/recommendation/WineDetailPage'))
const MyBarPage = lazy(() => import('./features/bar/MyBarPage'))
const CocktailsPage = lazy(() => import('./features/cocktail/CocktailsPage'))
const CocktailDetailPage = lazy(() => import('./features/cocktail/CocktailDetailPage'))
const SpiritsPage = lazy(() => import('./features/spirits/SpiritsPage'))
const SpiritDetailPage = lazy(() => import('./features/spirits/SpiritDetailPage'))
const DesignPage = lazy(() => import('./features/design/DesignPage'))
const AiKeySettingsPage = lazy(() => import('./features/settings/AiKeySettingsPage'))
const AdminPage = lazy(() => import('./features/admin/AdminPage'))
const SearchPage = lazy(() => import('./features/search/SearchPage'))

function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<HomePage />} />
        <Route
          path="*"
          element={
            <Suspense fallback={<Loading />}>
              <Routes>
                <Route path="/onboarding" element={<OnboardingPage />} />
                <Route path="/recommend" element={<RecommendPage />} />
                <Route path="/pairing" element={<PairingPage />} />
                <Route path="/stores" element={<StoresPage />} />
                <Route path="/bars" element={<NearbyBarsPage />} />
                <Route path="/cellar/*" element={<CellarPage />} />
                <Route path="/party" element={<PartyPage />} />
                <Route path="/gift" element={<GiftPage />} />
                <Route path="/scan" element={<ScanPage />} />
                <Route path="/menu-scan" element={<MenuScanPage />} />
                <Route path="/aisle-scan" element={<AisleScanPage />} />
                <Route path="/chat" element={<ChatPage />} />
                <Route path="/guide/*" element={<GuidePage />} />
                <Route path="/share/:code" element={<SharePage />} />
                <Route path="/wine/:id" element={<WineDetailPage />} />
                <Route path="/bar/*" element={<MyBarPage />} />
                <Route path="/cocktails" element={<CocktailsPage />} />
                <Route path="/cocktail/:id" element={<CocktailDetailPage />} />
                <Route path="/spirits" element={<SpiritsPage />} />
                <Route path="/spirit/:id" element={<SpiritDetailPage />} />
                <Route path="/design" element={<DesignPage />} />
                <Route path="/settings/ai" element={<AiKeySettingsPage />} />
                <Route path="/admin" element={<AdminPage />} />
                <Route path="/search" element={<SearchPage />} />
                {/* 알 수 없는 URL — 빈 화면 대신 404. 하단 탭은 Layout이 유지 */}
                <Route
                  path="*"
                  element={
                    <Empty
                      title="페이지를 찾을 수 없어요"
                      hint="주소를 확인하거나 아래 탭에서 이동해 주세요"
                      emoji="🧭"
                    />
                  }
                />
              </Routes>
            </Suspense>
          }
        />
      </Route>
    </Routes>
  )
}

export default App
