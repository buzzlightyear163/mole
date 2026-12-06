import { Navigate, Route, Routes } from 'react-router-dom';
import Home from '../pages/Home';

/** Sajten är en enda sida (som referensen). Okända adresser skickas till startsidan. */
export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
