import { Link } from "react-router-dom";

import Navbar from "../../components/navbar.jsx";
import Footer from "../../components/footer.jsx";
import Seo from "../../components/seo.jsx";
import "../../css/misc/deckGuidelines.css";
export default function DeckGuidelines() {
  return (
    <>
      <Seo
        title="Deck Guidelines | Tbot"
        description="Review Tbot's deck submission guidelines and requirements for Budget, Competitive, Ladder, and Meme decks."
      />
      <Navbar />
      <main className="deck-guidelines-page">
        <header className="deck-guidelines-header">
          <h1>Deck Guidelines & Requirements</h1>
          <p>
            Please review the following guidelines before submitting a deck to
            Tbot.
          </p>
        </header>
        <section className="deck-guidelines-section">
          <h2>Submission Requirements</h2>
          <ol className="deck-guidelines-list">
            <li>
              <h3>Deck Quality</h3>
              <p>
                Decks submitted must be fairly well made. They should have a
                solid strategy, use cards that are relevant and ideal for that
                strategy, and attempt to run optimized ratios. Avoid including
                random 1x cards without a clear purpose.
              </p>
            </li>
            <li>
              <h3>Playable In-Game</h3>
              <p>
                Decks cannot be hacked and must be usable in-game. They must
                contain exactly 40 cards and cannot run more than 4 copies of
                any individual card.
              </p>
            </li>
            <li>
              <h3>Supported Game Versions</h3>
              <p>
                Do not submit decks made in modded versions of Plants vs.
                Zombies Heroes or on deck-building websites like Sprout. Tbot is
                solely for PvZH decks built in the original game. Mods such as
                Syndrome and others are not supported.
              </p>
            </li>
            <li>
              <h3>Uniqueness & Optimization</h3>
              <p>
                The goal of Tbot decks is to compile relatively optimized
                versions of decks of all types. Strategies should be both unique
                from other decks in the database and well executed.
              </p>
              <p>
                Before submitting, check the existing{" "}
                <Link to="/decklists">Tbot decklists</Link> to see whether a
                similar deck already exists.
              </p>
            </li>

            <li>
              <h3>Updating Existing Decks</h3>
              <p>
                You may still submit and replace a similar deck if you believe
                yours is significantly better.
              </p>
              <p>
                Visit the <Link to="/publicdecks">public decks page</Link> or
                your personal decks page. Open the deck modal by clicking on a
                deck, then click Suggest Deck. Find the deck you want to update
                through the <strong>Update Existing Deck</strong> tab.
              </p>
            </li>
            <li>
              <h3>Deck Suggestion Cooldown</h3>
              <p>
                You must wait 7 days between deck suggestions and deck update
                submissions. This cooldown applies only to deck submissions and
                updates, not general website suggestions or bug reports.
              </p>
            </li>
          </ol>
        </section>

        <section className="deck-guidelines-section">
          <h2>Deck Category Requirements</h2>

          <div className="deck-guidelines-categories">
            <article className="deck-guidelines-category">
              <h3>Budget Decks</h3>
              <p>
                Should be cheap lists within the 2k–15k cost range. These decks
                are made and optimized for ranked gameplay.
              </p>
            </article>

            <article className="deck-guidelines-category">
              <h3>Competitive Decks</h3>
              <p>
                Require actual testing data to validate them as one of the best
                decks for a particular hero.
              </p>
            </article>

            <article className="deck-guidelines-category">
              <h3>Ladder Decks</h3>
              <p>
                Should be made to crush ladder, performing well in Taco/Ultimate
                League specifically.
              </p>
            </article>

            <article className="deck-guidelines-category">
              <h3>Meme Decks</h3>
              <p>
                Should be well-made and fun decks that feature unique, gimmicky
                concepts.
              </p>
            </article>
          </div>
        </section>

        <section className="deck-guidelines-section">
          <h2>How to Submit a Deck</h2>

          <p>
            Before submitting, it is recommended to ask for feedback in the{" "}
            <strong>deck-help</strong> channel in the Tbot Discord server or in
            other PvZH communities, such as <strong> the r/PvZH discord</strong>
            . Getting feedback from other players can help identify weaknesses,
            improve card ratios, and further optimize your deck before
            submitting it.
          </p>

          <p>
            Decks should be submitted through the{" "}
            <Link to="/publicdecks">public decks page</Link> or from your
            personal decks page. When submitting a new deck, make sure to
            suggest it as a <strong>New Deck</strong> if you arent submitting an
            update to an existing deck. When decks are submitted they will be
            posted in the Tbot discord inside the deck-suggestions channel for
            Tbot Judges and the Tbot community to review.
          </p>
          <div className="deck-guidelines-buttons">
            <Link
              to="https://discord.gg/Tg2eMUgmdj"
              className="deck-guidelines-button"
            >
              Tbot Discord{" "}
            </Link>
            <Link
              to="https://discord.gg/pvzheroes"
              className="deck-guidelines-button"
            >
              R/PvZHeroes Discord
            </Link>
          </div>
        </section>

        <section className="deck-guidelines-section">
          <h2>How Decks Are Tested</h2>
          <p>
            Submitted decks may be selected by Tbone for testing and gameplay
            showcases on the Tbot YouTube and Twitch channels. This provides an
            opportunity for decks to receive additional testing, exposure, and
            feedback from the community. If the deck suggestion is in the
            ladder, meme, or budget category then Tbone will test the deck in
            the Ranked game mode, Competitive decks are tested against one of
            the Tbot Judges. After the testing is done Tbone will ask the Tbot
            Judges for feedback and send this feedback into the suggestion post
            before deciding to deny or add the deck to the tbot website.
          </p>

          <div className="deck-guidelines-buttons">
            <a
              href="https://www.youtube.com/@PVZHTbot"
              target="_blank"
              rel="noopener noreferrer"
              className="deck-guidelines-button"
            >
              Tbot YouTube
            </a>

            <a
              href="https://www.twitch.tv/pvzhtbot"
              target="_blank"
              rel="noopener noreferrer"
              className="deck-guidelines-button"
            >
              Tbot Twitch
            </a>
          </div>
        </section>

        <section className="deck-guidelines-actions">
          <h2>Ready to Submit?</h2>
          <p>
            Browse existing decks or head over to the public decks page to
            submit your own deck.
          </p>

          <div className="deck-guidelines-buttons">
            <Link to="/decklists" className="deck-guidelines-button">
              Browse Decks
            </Link>

            <Link to="/publicdecks" className="deck-guidelines-button">
              Submit a Deck
            </Link>
          </div>
        </section>
      </main>

      <Footer />
    </>
  );
}
