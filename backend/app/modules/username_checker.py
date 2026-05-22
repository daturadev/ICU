from __future__ import annotations

import asyncio
from typing import NamedTuple

import httpx

from app.core.config import settings
from app.models.search import ModuleResult, ModuleStatus, QueryType
from app.modules.base import BaseModule


class Platform(NamedTuple):
    name: str
    url: str
    # "status" = 200 means found; "not_found_string" checks body; "status_404" means 404 = not found
    check: str = "status"
    not_found_string: str = ""


PLATFORMS: list[Platform] = [
    Platform("GitHub", "https://github.com/{}"),
    Platform("GitLab", "https://gitlab.com/{}"),
    Platform("Bitbucket", "https://bitbucket.org/{}/"),
    Platform("Twitter/X", "https://x.com/{}"),
    Platform("Instagram", "https://www.instagram.com/{}/"),
    Platform("TikTok", "https://www.tiktok.com/@{}"),
    Platform("YouTube", "https://www.youtube.com/@{}"),
    Platform("Twitch", "https://www.twitch.tv/{}"),
    Platform("Reddit", "https://www.reddit.com/user/{}/"),
    Platform("Pinterest", "https://www.pinterest.com/{}/"),
    Platform("Telegram", "https://t.me/{}"),
    Platform("LinkedIn", "https://www.linkedin.com/in/{}/"),
    Platform("Steam", "https://steamcommunity.com/id/{}"),
    Platform("Spotify", "https://open.spotify.com/user/{}"),
    Platform("SoundCloud", "https://soundcloud.com/{}"),
    Platform("Medium", "https://medium.com/@{}"),
    Platform("Dev.to", "https://dev.to/{}"),
    Platform("Mastodon", "https://mastodon.social/@{}"),
    Platform("Tumblr", "https://{}.tumblr.com"),
    Platform("Flickr", "https://www.flickr.com/people/{}/"),
    Platform("Vimeo", "https://vimeo.com/{}"),
    Platform("Patreon", "https://www.patreon.com/{}"),
    Platform("Ko-fi", "https://ko-fi.com/{}"),
    Platform("Replit", "https://replit.com/@{}"),
    Platform("Behance", "https://www.behance.net/{}"),
    Platform("Dribbble", "https://dribbble.com/{}"),
    Platform("HackerNews", "https://news.ycombinator.com/user?id={}"),
    Platform("Keybase", "https://keybase.io/{}"),
    Platform("npm", "https://www.npmjs.com/~{}"),
    Platform("PyPI", "https://pypi.org/user/{}/"),
    Platform("Docker Hub", "https://hub.docker.com/u/{}/"),
    Platform("CodePen", "https://codepen.io/{}"),
    Platform("HashNode", "https://hashnode.com/@{}"),
    Platform("Quora", "https://www.quora.com/profile/{}"),
    Platform("HuggingFace", "https://huggingface.co/{}"),
    Platform("ProductHunt", "https://www.producthunt.com/@{}"),
    Platform("Gravatar", "https://gravatar.com/{}"),
    Platform("Substack", "https://{}.substack.com"),
    Platform("Letterboxd", "https://letterboxd.com/{}"),
    Platform("Goodreads", "https://www.goodreads.com/{}"),
    Platform("Last.fm", "https://www.last.fm/user/{}"),
    Platform("Chess.com", "https://www.chess.com/member/{}"),
    Platform("Lichess", "https://lichess.org/@/{}"),
    Platform("Kaggle", "https://www.kaggle.com/{}"),
]

HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) "
        "Chrome/124.0.0.0 Safari/537.36"
    )
}


async def _check(client: httpx.AsyncClient, platform: Platform, username: str) -> dict:
    url = platform.url.format(username)
    try:
        r = await client.head(url, headers=HEADERS, follow_redirects=True)
        found = r.status_code == 200
        return {"platform": platform.name, "url": url, "found": found, "status": r.status_code}
    except Exception:
        return {"platform": platform.name, "url": url, "found": False, "status": None}


class UsernameCheckerModule(BaseModule):
    name = "Username Search"
    category = "username"
    applicable_to = [QueryType.USERNAME]

    async def run(self, query: str, query_type: QueryType) -> ModuleResult:
        sem = asyncio.Semaphore(15)

        async def guarded(platform: Platform) -> dict:
            async with sem:
                return await _check(client, platform, query)

        async with httpx.AsyncClient(timeout=settings.username_check_timeout) as client:
            results = await asyncio.gather(*[guarded(p) for p in PLATFORMS])

        found = [r for r in results if r["found"]]
        not_found = [r for r in results if not r["found"]]

        return ModuleResult(
            module=self.name,
            category=self.category,
            status=ModuleStatus.SUCCESS,
            data={
                "username": query,
                "found_count": len(found),
                "checked_count": len(PLATFORMS),
                "found": found,
                "not_found": not_found,
            },
        )
