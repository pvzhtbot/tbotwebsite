
import { next, rewrite } from "@vercel/functions";

const BOT_USER_AGENT =
  /(discordbot|facebookexternalhit|facebot|twitterbot|linkedinbot|slackbot|telegrambot|whatsapp|skypeuripreview|googlebot|bingbot|yandexbot|duckduckbot)/i;

export default function proxy(request) {
  const url = new URL(request.url);
  const userAgent = request.headers.get("user-agent") || "";

  if (
    url.pathname !== "/" ||
    !url.searchParams.has("deck") ||
    !BOT_USER_AGENT.test(userAgent)
  ) {
    return next();
  }

  url.pathname = "/api/deck-og";
  url.searchParams.set("path", "/");

  return rewrite(url);
}
