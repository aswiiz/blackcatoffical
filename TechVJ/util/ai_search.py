# Don't Remove Credit #blackcatoffical
# TechVJ AI Smart Movie Search Engine using Google Gemini API

import os
import re
import json
import time
import logging
import asyncio
from typing import Optional, Dict, Any, List
import aiohttp
from info import GEMINI_API_KEY

logger = logging.getLogger(__name__)

# Configurable settings
GEMINI_MODEL = os.environ.get("GEMINI_MODEL", "gemini-3.5-flash-lite")
GEMINI_TIMEOUT = int(os.environ.get("GEMINI_TIMEOUT", "10"))
MAX_ALTERNATIVES = 4

# In-memory LRU cache to reduce API calls
# query.lower().strip() -> (result_dict, expiry_timestamp)
_IN_MEMORY_CACHE: Dict[str, tuple] = {}
CACHE_TTL = 3600  # 1 hour in-memory

# Rate limiting per user: user_id -> [timestamps]
_RATE_LIMITS: Dict[int, List[float]] = {}
MAX_REQUESTS_PER_MINUTE = 10


def _clean_term(term: str) -> str:
    """Sanitize query string by removing MongoDB and regex special characters."""
    if not isinstance(term, str):
        return ""
    # Remove braces, brackets, backslashes, dollar signs
    cleaned = re.sub(r'[\$\{\}\[\]\\]', '', term)
    cleaned = re.sub(r'\s+', ' ', cleaned).strip()
    return cleaned


def is_rate_limited(user_id: int) -> bool:
    """Check if a user is exceeding rate limits (10 requests per minute)."""
    if not user_id:
        return False
    now = time.time()
    timestamps = _RATE_LIMITS.get(user_id, [])
    # Keep only timestamps in the last 60 seconds
    timestamps = [t for t in timestamps if now - t < 60]
    _RATE_LIMITS[user_id] = timestamps

    if len(timestamps) >= MAX_REQUESTS_PER_MINUTE:
        logger.warning(f"User {user_id} hit AI search rate limit ({MAX_REQUESTS_PER_MINUTE} req/min).")
        return True
    
    timestamps.append(now)
    _RATE_LIMITS[user_id] = timestamps
    return False


class AISearchEngine:
    def __init__(self, api_key: Optional[str] = None, model: str = GEMINI_MODEL, timeout: int = GEMINI_TIMEOUT):
        self.api_key = api_key or GEMINI_API_KEY
        self.model = model
        self.timeout = timeout

    async def correct_movie_query(self, query: str, user_id: int = 0) -> Optional[Dict[str, Any]]:
        """
        Asynchronously call Google Gemini API with structured JSON output
        to correct spelling, identify alternative movie titles, and extract release year.
        
        Returns validated Dict:
        {
            "original_query": str,
            "corrected_title": str,
            "alternative_queries": [str],
            "year": Optional[int],
            "is_movie": bool
        }
        """
        if not self.api_key:
            logger.debug("No GEMINI_API_KEY provided; skipping AI smart search.")
            return None

        clean_raw = query.strip()
        if len(clean_raw) < 2 or len(clean_raw) > 100:
            return None

        # Check in-memory cache
        cache_key = clean_raw.lower()
        now = time.time()
        if cache_key in _IN_MEMORY_CACHE:
            cached_val, expiry = _IN_MEMORY_CACHE[cache_key]
            if now < expiry:
                logger.debug(f"AI Search cache hit (in-memory) for: '{clean_raw}'")
                return cached_val
            else:
                del _IN_MEMORY_CACHE[cache_key]

        # Rate limiting check
        if is_rate_limited(user_id):
            return None

        endpoint = f"https://generativelanguage.googleapis.com/v1beta/models/{self.model}:generateContent?key={self.api_key}"
        headers = {"Content-Type": "application/json"}

        system_instruction = (
            "You are an expert movie title search and spelling correction assistant for a Telegram movie filter bot.\n"
            "A user has searched for a movie or TV series title that may have typos, spelling mistakes, missing words, "
            "alternative titles, or regional transliterations.\n"
            "Examples:\n"
            "- 'Avanger Endgame' -> corrected_title: 'Avengers: Endgame', alternatives: ['Avengers Endgame', 'Avengers Endgame 2019'], year: 2019\n"
            "- 'Avtar 2' -> corrected_title: 'Avatar: The Way of Water', alternatives: ['Avatar 2', 'Avatar The Way of Water'], year: 2022\n"
            "- 'Intestellar' -> corrected_title: 'Interstellar', alternatives: ['Interstellar 2014'], year: 2014\n"
            "- 'Spiderman no way home' -> corrected_title: 'Spider-Man: No Way Home', alternatives: ['Spider Man No Way Home', 'Spiderman No Way Home'], year: 2021\n"
            "- 'Bahubali 2' -> corrected_title: 'Baahubali 2: The Conclusion', alternatives: ['Baahubali 2', 'Bahubali 2'], year: 2017\n"
            "Rules:\n"
            "1. Output strictly valid JSON matching the specified schema.\n"
            "2. Never hallucinate fake movies or invent non-existent titles.\n"
            "3. If query is already correct, return it as corrected_title.\n"
            "4. alternative_queries should contain 2-4 clean variations without symbols (colons, dashes) for database regex matching."
        )

        user_prompt = f"Identify and correct this movie search query: \"{clean_raw}\""

        payload = {
            "system_instruction": {
                "parts": [{"text": system_instruction}]
            },
            "contents": [
                {
                    "role": "user",
                    "parts": [{"text": user_prompt}]
                }
            ],
            "generationConfig": {
                "response_mime_type": "application/json",
                "response_schema": {
                    "type": "OBJECT",
                    "properties": {
                        "original_query": {"type": "STRING"},
                        "corrected_title": {"type": "STRING"},
                        "alternative_queries": {
                            "type": "ARRAY",
                            "items": {"type": "STRING"}
                        },
                        "year": {"type": "INTEGER"},
                        "is_movie": {"type": "BOOLEAN"}
                    },
                    "required": ["original_query", "corrected_title", "alternative_queries", "is_movie"]
                }
            }
        }

        try:
            client_timeout = aiohttp.ClientTimeout(total=self.timeout)
            async with aiohttp.ClientSession(timeout=client_timeout) as session:
                async with session.post(endpoint, headers=headers, json=payload) as resp:
                    if resp.status != 200:
                        err_text = await resp.text()
                        masked_key = self.api_key[:4] + "..." + self.api_key[-4:] if len(self.api_key) > 8 else "***"
                        logger.warning(f"Gemini API returned status {resp.status} (key: {masked_key}): {err_text[:200]}")
                        return None

                    data = await resp.json()
                    candidates = data.get("candidates", [])
                    if not candidates:
                        return None

                    content_parts = candidates[0].get("content", {}).get("parts", [])
                    if not content_parts:
                        return None

                    raw_text = content_parts[0].get("text", "").strip()
                    # Strip possible markdown code fence
                    if raw_text.startswith("```json"):
                        raw_text = raw_text[7:]
                    if raw_text.startswith("```"):
                        raw_text = raw_text[3:]
                    if raw_text.endswith("```"):
                        raw_text = raw_text[:-3]
                    raw_text = raw_text.strip()

                    parsed = json.loads(raw_text)
                    validated = self._validate_and_sanitize(parsed, clean_raw)

                    if validated:
                        # Cache the validated response
                        _IN_MEMORY_CACHE[cache_key] = (validated, now + CACHE_TTL)
                        logger.info(f"AI Smart Search: '{clean_raw}' -> '{validated['corrected_title']}' ({validated.get('year')})")
                    return validated

        except asyncio.TimeoutError:
            logger.warning(f"Gemini API request timed out after {self.timeout}s for query: '{clean_raw}'")
            return None
        except json.JSONDecodeError as je:
            logger.warning(f"Gemini API returned malformed JSON for '{clean_raw}': {je}")
            return None
        except Exception as e:
            logger.error(f"Unexpected error in AI Smart Search: {e}")
            return None

    def _validate_and_sanitize(self, data: Any, original: str) -> Optional[Dict[str, Any]]:
        """Validate JSON structure and sanitize all output values against untrusted input."""
        if not isinstance(data, dict):
            return None

        corrected = data.get("corrected_title")
        if not corrected or not isinstance(corrected, str):
            return None

        clean_corrected = _clean_term(corrected)
        if len(clean_corrected) < 2:
            return None

        # Clean alternative queries
        raw_alts = data.get("alternative_queries", [])
        if not isinstance(raw_alts, list):
            raw_alts = []

        clean_alts = []
        for alt in raw_alts:
            if isinstance(alt, str):
                c = _clean_term(alt)
                if c and c.lower() != clean_corrected.lower() and c.lower() not in [a.lower() for a in clean_alts]:
                    clean_alts.append(c)
                if len(clean_alts) >= MAX_ALTERNATIVES:
                    break

        # Year validation
        year = data.get("year")
        if isinstance(year, (int, float)):
            year = int(year)
            if year < 1900 or year > 2035:
                year = None
        else:
            year = None

        is_movie = bool(data.get("is_movie", True))

        return {
            "original_query": original,
            "corrected_title": clean_corrected,
            "alternative_queries": clean_alts,
            "year": year,
            "is_movie": is_movie
        }


# Global singleton instance
ai_search = AISearchEngine()
