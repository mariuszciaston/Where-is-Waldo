import { BrowserRouter, Route, Routes } from "react-router-dom";

import { Game } from "./features/game/Game";
import { Gallery } from "./features/levels/Gallery";
import "./App.css";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Gallery />} path="/" />
        <Route element={<Game />} path="/play/:levelId" />
        <Route element={<Game />} path="/rounds/:id" />
        <Route element={<Gallery />} path="/scores/:levelId" />
      </Routes>
    </BrowserRouter>
  );
}
