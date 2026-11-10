import { useEffect, useState } from "react";
import { API_BASE_URL } from "../utils/api";
import "../css/footer.css";

function Footer({ credits }) {
  const year = new Date().getFullYear();
  const [customStatus, setCustomStatus] = useState(null);

  useEffect(() => {
  let active = true;
  let interval;

  const fetchStatus = async () => {
    try {
      const response = await fetch(
        `${API_BASE_URL}/tbotapp/random-status/`,
      );

      if (!response.ok) {
        throw new Error("Failed to fetch custom status");
      }

      const data = await response.json();

      if (active) {
        setCustomStatus(data.status ? data : null);
      }
    } catch (error) {
      console.error("Error fetching footer status:", error);
    }
  };

  const startRotation = async () => {
    await fetchStatus();

    if (active) {
      interval = setInterval(fetchStatus, 300000);
    }
  };

  void startRotation();

  return () => {
    active = false;
    clearInterval(interval);
  };
}, []);

  return (
    <footer className="site-footer">
      <div className="footer-content">
        <p>
          © {year} Tbot. All rights reserved. Web page designed and coded by{" "}
          <span className="footer-highlight">Tbone</span>.
          <br />
          Credit to <span className="footer-highlight">Flowerr</span> on Discord for footer, homepage, and card explanations backgrounds.
          <br />
          Credit to <span className="footer-highlight">LumpyMilkTea</span> for
          veterans day navbar icon. <br/>
          Credit to <span className="footer-highlight">AirheadZ</span> for banners on the following pages: Decklists, Legacy Decks, Public Decks and Card Info
        </p>

        {customStatus && (
          <p className="footer-status">
            "{customStatus.status}" - {customStatus.creator}
          </p>
        )}

        {credits && <p className="footer-credits">{credits}</p>}

        <p className="footer-disclaimer">
          Plants vs. Zombies Heroes is a trademark of Electronic Arts Inc. Tbot
          is an unofficial fan project and is not affiliated with or endorsed by
          EA or PopCap Games.
        </p>
      </div>
    </footer>
  );
}

export default Footer;
