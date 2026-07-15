import { Routes, Route } from 'react-router-dom'
import Layout from './components/ui/Layout'
import HomePage from './features/home/HomePage'
import OnboardingPage from './features/onboarding/OnboardingPage'
import RecommendPage from './features/recommendation/RecommendPage'
import PairingPage from './features/pairing/PairingPage'
import StoresPage from './features/stores/StoresPage'
import CellarPage from './features/cellar/CellarPage'
import PartyPage from './features/party/PartyPage'
import GiftPage from './features/gift/GiftPage'
import ScanPage from './features/scan/ScanPage'
import ChatPage from './features/chat/ChatPage'
import GuidePage from './features/guide/GuidePage'
import SharePage from './features/share/SharePage'
import WineDetailPage from './features/recommendation/WineDetailPage'
import MyBarPage from './features/bar/MyBarPage'
import CocktailsPage from './features/cocktail/CocktailsPage'
import CocktailDetailPage from './features/cocktail/CocktailDetailPage'
import SpiritsPage from './features/spirits/SpiritsPage'
import SpiritDetailPage from './features/spirits/SpiritDetailPage'
import DesignPage from './features/design/DesignPage'
import AdminPage from './features/admin/AdminPage'

function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/onboarding" element={<OnboardingPage />} />
        <Route path="/recommend" element={<RecommendPage />} />
        <Route path="/pairing" element={<PairingPage />} />
        <Route path="/stores" element={<StoresPage />} />
        <Route path="/cellar/*" element={<CellarPage />} />
        <Route path="/party" element={<PartyPage />} />
        <Route path="/gift" element={<GiftPage />} />
        <Route path="/scan" element={<ScanPage />} />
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
        <Route path="/admin" element={<AdminPage />} />
      </Route>
    </Routes>
  )
}

export default App
