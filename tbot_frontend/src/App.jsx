import "./css/app.css";
import "./css/navbar.css";
import ScrollToTop from "./components/scrollToTop.jsx";
import AppRoutes from "./routes.jsx";

function App() {
  return (
    <>
      <ScrollToTop />
      <AppRoutes />
    </>
  );
}

export default App;
