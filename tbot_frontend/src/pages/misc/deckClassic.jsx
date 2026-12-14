import Navbar from "../../components/navbar.jsx";
import Footer from "../../components/footer.jsx";
import Seo from "../../components/seo.jsx";
import { Link } from "react-router-dom";

import "../../css/misc/deckClassic.css";

const RULES = [
  {
    title: "Original Decks Only",
    description:
      "No modifications of official Tbot DB decks are allowed. Uploading your version of Trickstache, Sham Control, Logbait, or other official Tbot decks will not count. All submitted decks must be original. If an official deck or an modification of an offical deck is selected, it will be rerolled.",
  },
  {
    title: "Creators Must Be in the Discord Server",
    description:
      "The deck creator must be a member of the Tbot Discord server.",
  },
  {
    title: "One Selected Deck Per Creator",
    description:
      "Each creator can only have one deck selected. Once a deck from a creator has been picked, their other decks cannot be selected again during the event. If another deck from the same creator is selected, it will be rerolled.",
  },
  {
    title: "Public Tbot Profile Required",
    description:
      "You must have your Discord account linked to the Tbot website and your profile must be public. Private profiles do not appear on the Public Decks page and cannot participate.",
  },
  {
    title: "All Deck Categories Accepted",
    description: "Any deck category is accepted, including budget decks.",
  },
  {
    title: "Original PvZ Heroes Game Only",
    description:
      "Decks must be created in the original Plants vs. Zombies Heroes game. Decks made using PvZ Heroes mods or external deckbuilding websites are not accepted.",
  },
  {
    title: "Official Tbot DB Decks Cannot Participate",
    description:
      "User-uploaded decks that have already been accepted into Tbot's official database cannot be selected. If one is selected, a reroll will occur.",
  },
  {
    title: "Decks That Won Last Month Cannot Be Selected",
    description: "Wildtron can not be reselected to compete in the next Tbot deck classic since it won last month."
  }
];

function DeckClassic() {
  return (
    <div className="deck-classic-page">
      <Seo
        title="Tbot Deck Classic | Tbot"
        description="Learn about the Tbot Deck Classic, its deck selection process, participation rules, and how to submit your own Plants vs. Zombies Heroes decks."
        canonical="/deckclassic"
      />

      <Navbar />

      <main className="deck-classic-main">
        <section className="deck-classic-hero">
          <p className="deck-classic-eyebrow">Tbot Community Event</p>

          <h1>Tbot Deck Classic</h1>

          <p className="deck-classic-subtitle">
            Discover the best community-created Plants vs. Zombies Heroes decks.
          </p>

          <img
            className="deck-classic-banner"
            src="https://cdn.pvzhtbot.com/tbotdeckclassic.webp"
            alt="Tbot Deck Classic artwork"
          />

          <p>
            The Tbot Deck Classic is a monthly community event where five
            randomly selected public Plant decks and five randomly selected
            public Zombie decks compete on ladder.
          </p>

          <p>
            Tbone plays each selected deck until it loses. Once a deck loses, it
            is eliminated and another randomly selected deck takes its place.
          </p>

          <p>
            The deck with the most wins is showcased on the Tbot homepage as the{" "}
            <strong>Tbot Deck Classic Winner</strong>. Its creator also receives the special{" "}
            <strong>Tbot Deck Classic Winner</strong> Discord role.
          </p>

          <div className="deck-classic-actions">
            <a
              href="https://pvzhtbot.com/publicdecks"
              target="_blank"
              rel="noopener noreferrer"
            >
              Browse Public Decks
            </a>

            <a
              href="https://discord.gg/E5XzKf2PjN"
              target="_blank"
              rel="noopener noreferrer"
            >
              Join Tbot Discord
            </a>
          </div>
        </section>

        <section className="deck-classic-section">
          <h2>How the Deck Classic Works</h2>

          <div className="deck-classic-steps">
            <article>
              <span>01</span>
              <h3>Deck Selection</h3>
              <p>
                Five random Plant decks and five random Zombie decks are
                selected from public user-uploaded decks.
              </p>
            </article>

            <article>
              <span>02</span>
              <h3>Ladder Matches</h3>
              <p>Tbone plays each selected deck on ladder until it loses.</p>
            </article>

            <article>
              <span>03</span>
              <h3>Deck Elimination</h3>
              <p>
                Once a deck loses, it is eliminated and another deck is randomly
                selected.
              </p>
            </article>

            <article>
              <span>04</span>
              <h3>Winner Showcase</h3>
              <p>
                The deck with the most wins becomes the Deck of the Month, and
                its creator receives the winner role.
              </p>
            </article>
          </div>
        </section>

        <section className="deck-classic-section">
          <h2>Rules of the Tbot Deck Classic</h2>

          <p className="deck-classic-section-intro">
            Make sure your deck meets all of the following requirements before
            entering.
          </p>

          <div className="deck-classic-rules">
            {RULES.map((rule, index) => (
              <article className="deck-classic-rule" key={rule.title}>
                <span>{String(index + 1).padStart(2, "0")}</span>

                <div>
                  <h3>{rule.title}</h3>
                  <p>{rule.description}</p>
                </div>
              </article>
            ))}
          </div>
        </section>

        <section className="deck-classic-section">
          <h2>How to Upload Your Deck</h2>

          <div className="deck-classic-upload">
            <img
              src="https://cdn.pvzhtbot.com/art/airheadz/public_deck_banner.webp"
              alt="Tbot public decks"
            />

            <div>
              <p>
                Visit the Tbot website and log in with Discord. Open your navbar
                profile menu and navigate to:
              </p>

              <ol>
                <li>User Dashboard</li>
                <li>My Decklists</li>
                <li>Manage</li>
                <li>+ Add Deck</li>
              </ol>

              <p>Complete the submission form to upload your deck.</p>

              <a
                href="https://pvzhtbot.com/dashboard/decks"
                target="_blank"
                rel="noopener noreferrer"
              >
                Manage Your Decks
              </a>
            </div>
          </div>

          <div className="deck-classic-notice">
            <h3>Can I edit my deck after uploading?</h3>

            <p>
              Yes. You may edit your deck before it is selected for the Deck
              Classic. However, if you make changes after your deck has been
              selected, Tbone will not edit or replay that deck on stream.
            </p>

            <p>
              To edit a deck, open your Deck Manager, select the deck, choose
              Edit Deck, make your changes, and save the deck.
            </p>
          </div>
        </section>

        <section className="deck-classic-section">
          <h2>Selections, Results, and Streams</h2>

          <div className="deck-classic-streams">
            <img
              src="https://cdn.pvzhtbot.com/art/flowerr/johncena_swabbie.png"
              alt="Tbot community artwork"
            />

            <div>
              <p>
                Watch the Deck Classic stream to see which decks are randomly
                selected.
              </p>

              <p>
                You can also follow the{" "}
                <a href="https://discord.com/channels/692924793447645285/1574280075757756546">
                  Tbot Deck Classic thread
                </a>{" "}
                for announcements about selected decks, winners, and stream
                VODs.
              </p>

              <div className="deck-classic-actions">
                <a
                  href="https://www.youtube.com/@PVZHTbot"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Tbot YouTube
                </a>

                <a
                  href="https://www.twitch.tv/pvzhtbot"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Tbot Twitch
                </a>
              </div>
            </div>
          </div>
        </section>

        <section className="deck-classic-date">
          <p className="deck-classic-eyebrow">Event Schedule</p>

          <h2>When Is the Tbot Deck Classic?</h2>

          <p>The announced event time is:</p>

          <p className="deck-classic-countdown">
            <time dateTime="2026-12-14T22:00:00Z">
              January 14, 2026 at 9:30 AM EST
            </time>
          </p>

          <p>
            The event will be streamed on both Twitch and YouTube. Make sure to
            follow the channels so you don't miss it!
          </p>

          <p>
            You will have a month to upload any decks you want considered
            for the event.
          </p>

          <div className="deck-classic-actions">
            <Link to="/publicdecks">Find decks competing in the classic</Link>
            <Link to="/">Return to Tbot Homepage</Link>
          </div>
        </section>
      </main>

      <Footer
        credits="Thank you to Flowerr and Airheadz
            for their Tbot artwork contributions and to the community members who helped workshop the Deck
            Classic rules and suggested the event."
      />
    </div>
  );
}

export default DeckClassic;
