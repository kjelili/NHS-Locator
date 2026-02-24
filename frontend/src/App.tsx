import { Routes, Route, Navigate } from 'react-router-dom';
import { useAppStore } from './store/appStore';
import Welcome from './components/Welcome/Welcome';
import Home from './components/Home/Home';
import FacilityDetailsPage from './components/FacilityDetails/FacilityDetailsPage';
import FavoritesPage from './components/Favorites/FavoritesPage';

function App() {
  const { hasSeenWelcome } = useAppStore();

  return (
    <div className="min-h-screen bg-mesh">
      <Routes>
        <Route 
          path="/" 
          element={
            hasSeenWelcome ? <Home /> : <Navigate to="/welcome" replace />
          } 
        />
        <Route path="/welcome" element={<Welcome />} />
        <Route path="/home" element={<Home />} /> {/* Direct access to Home */}
        <Route path="/facility/:id" element={<FacilityDetailsPage />} />
        <Route path="/favorites" element={<FavoritesPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </div>
  );
}

export default App;
