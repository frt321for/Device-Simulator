import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { ThemeProvider } from "./context/ThemeContext";
import Layout from "./components/Layout";
import BrokerSettings from "./pages/BrokerSettings";
import Templates from "./pages/Templates";
import Instances from "./pages/Instances";
import Rules from "./pages/Rules";
import Logs from "./pages/Logs";
import Monitor from "./pages/Monitor";

function App() {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Layout />}>
            <Route index element={<Navigate to="/monitor" replace />} />
            <Route path="broker" element={<BrokerSettings />} />
            <Route path="templates" element={<Templates />} />
            <Route path="instances" element={<Instances />} />
            <Route path="rules" element={<Rules />} />
            <Route path="logs" element={<Logs />} />
            <Route path="monitor" element={<Monitor />} />
          </Route>
        </Routes>
      </BrowserRouter>
    </ThemeProvider>
  );
}

export default App;
