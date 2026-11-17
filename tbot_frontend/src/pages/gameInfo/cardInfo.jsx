import Navbar from "../../components/navbar.jsx";
import Footer from "../../components/footer.jsx";
import CardBrowser from "../../components/cardBrowser.jsx";
import Seo from "../../components/seo.jsx";
import "../../css/cardInfo.css";
import "../../css/navbar.css";
import "../../css/loading.css";

export default function CardInfo() {
  return (
    <>
  <Seo
  title="Card Database | Tbot"
  description="Browse the Plants vs. Zombies Heroes card database on Tbot. Search and filter cards by class, type, cost, attack, health, tribe, rarity, set, and abilities."
  canonical="/cardinfo"
/>
      <Navbar />
      <CardBrowser />
      <Footer credits="Special thanks to The_Cute_Chick, otherwise known as TCC, for transcribing most of the initial card information used here." />
    </>
  );
}
