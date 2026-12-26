import { BrowserRouter, Route, Routes } from "react-router-dom";

import { Gallery } from "./features/levels/Gallery";
import "./App.css";

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Gallery />} path="/" />
        <Route element={<Gallery />} path="/play/:levelId" />
        <Route element={<Gallery />} path="/rounds/:id" />
        <Route element={<Gallery />} path="/scores/:levelId" />
      </Routes>
    </BrowserRouter>
  );
}
