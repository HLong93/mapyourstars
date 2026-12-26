#!/usr/bin/env python3
"""
Deterministic real-world lifestyle metadata enrichment for all 291 destinations
in src/data/relocationCities.json (MapYourStars V5).

Adds 5 verified fields to every CityLocation record while preserving all
existing fields untouched:
  - walkableSafe: bool
  - costTier: 'value' | 'moderate' | 'premium'
  - climateGroup: 'warm' | 'four-seasons' | 'cool'
  - terrain: 'coastal' | 'mountain' | 'metropolis' | 'sanctuary'
  - nomadFriendly: bool
"""

from __future__ import annotations

import json
from collections import Counter
from pathlib import Path
from typing import Dict, Tuple

REPO_ROOT = Path(__file__).resolve().parent.parent
CITIES_PATH = REPO_ROOT / "src" / "data" / "relocationCities.json"

VALID_COST = {"value", "moderate", "premium"}
VALID_CLIMATE = {"warm", "four-seasons", "cool"}
VALID_TERRAIN = {"coastal", "mountain", "metropolis", "sanctuary"}

# Tuple format: (walkableSafe, costTier, climateGroup, terrain, nomadFriendly)
CITY_LIFESTYLE: Dict[str, Tuple[bool, str, str, str, bool]] = {
    # === ICONIC (0–54) ===
    "shanghai": (True, "moderate", "four-seasons", "metropolis", True),
    "beijing": (True, "moderate", "four-seasons", "metropolis", False),
    "istanbul": (False, "value", "four-seasons", "metropolis", True),
    "mumbai": (False, "value", "warm", "metropolis", False),
    "sao-paulo": (False, "moderate", "warm", "metropolis", True),
    "mexico-city": (False, "moderate", "warm", "metropolis", True),
    "seoul": (True, "moderate", "four-seasons", "metropolis", True),
    "tokyo": (True, "premium", "four-seasons", "metropolis", True),
    "cairo": (False, "value", "warm", "metropolis", False),
    "london": (True, "premium", "four-seasons", "metropolis", True),
    "new-york": (True, "premium", "four-seasons", "metropolis", True),
    "taipei": (True, "moderate", "warm", "metropolis", True),
    "lima": (False, "value", "warm", "coastal", True),
    "hong-kong": (True, "premium", "warm", "metropolis", True),
    "rio-de-janeiro": (False, "moderate", "warm", "coastal", True),
    "sydney": (True, "premium", "warm", "coastal", True),
    "singapore": (True, "premium", "warm", "metropolis", True),
    "melbourne": (True, "premium", "four-seasons", "metropolis", True),
    "bangkok": (False, "value", "warm", "metropolis", True),
    "santiago": (False, "moderate", "four-seasons", "mountain", True),
    "cape-town": (False, "value", "warm", "coastal", True),
    "los-angeles": (False, "premium", "warm", "metropolis", True),
    "dubai": (False, "premium", "warm", "coastal", True),
    "berlin": (True, "moderate", "four-seasons", "metropolis", True),
    "madrid": (True, "moderate", "four-seasons", "metropolis", True),
    "jaipur": (False, "value", "warm", "sanctuary", False),
    "buenos-aires": (True, "moderate", "four-seasons", "metropolis", True),
    "toronto": (True, "premium", "four-seasons", "metropolis", True),
    "chicago": (False, "premium", "four-seasons", "metropolis", True),
    "rome": (True, "moderate", "warm", "metropolis", True),
    "paris": (True, "premium", "four-seasons", "metropolis", True),
    "vienna": (True, "premium", "four-seasons", "metropolis", True),
    "auckland": (True, "premium", "four-seasons", "coastal", True),
    "barcelona": (True, "moderate", "warm", "coastal", True),
    "munich": (True, "premium", "four-seasons", "metropolis", True),
    "kuala-lumpur": (False, "value", "warm", "metropolis", True),
    "prague": (True, "moderate", "four-seasons", "metropolis", True),
    "stockholm": (True, "premium", "cool", "coastal", True),
    "amsterdam": (True, "premium", "four-seasons", "metropolis", True),
    "marrakech": (False, "value", "warm", "sanctuary", True),
    "san-francisco": (True, "premium", "cool", "coastal", True),
    "denpasar": (False, "value", "warm", "coastal", True),
    "washington": (True, "premium", "four-seasons", "metropolis", True),
    "seville": (True, "moderate", "warm", "sanctuary", True),
    "vancouver": (True, "premium", "cool", "coastal", True),
    "copenhagen": (True, "premium", "cool", "coastal", True),
    "boston": (True, "premium", "four-seasons", "metropolis", True),
    "athens": (True, "moderate", "warm", "coastal", True),
    "lisbon": (True, "moderate", "warm", "coastal", True),
    "miami": (False, "premium", "warm", "coastal", True),
    "zurich": (True, "premium", "four-seasons", "mountain", True),
    "florence": (True, "moderate", "four-seasons", "sanctuary", True),
    "honolulu": (True, "premium", "warm", "coastal", True),
    "reykjavik": (True, "premium", "cool", "coastal", True),
    "queenstown": (True, "premium", "cool", "mountain", True),

    # === CREATIVE (55–130) ===
    "chengdu": (True, "value", "four-seasons", "metropolis", True),
    "ho-chi-minh-city": (False, "value", "warm", "metropolis", True),
    "johannesburg": (False, "value", "warm", "metropolis", False),
    "hanoi": (False, "value", "warm", "metropolis", True),
    "bogota": (False, "value", "cool", "mountain", True),
    "nairobi": (False, "value", "warm", "mountain", True),
    "busan": (True, "moderate", "four-seasons", "coastal", True),
    "izmir": (True, "value", "warm", "coastal", True),
    "taichung": (True, "moderate", "warm", "metropolis", False),
    "brisbane": (True, "moderate", "warm", "coastal", True),
    "osaka": (True, "moderate", "four-seasons", "metropolis", True),
    "salvador": (False, "value", "warm", "coastal", False),
    "dakar": (False, "value", "warm", "coastal", False),
    "havana": (False, "value", "warm", "coastal", False),
    "cordoba": (False, "value", "warm", "metropolis", False),
    "medellin": (False, "value", "warm", "mountain", True),
    "hamburg": (True, "moderate", "cool", "metropolis", True),
    "accra": (False, "value", "warm", "coastal", False),
    "montreal": (True, "moderate", "four-seasons", "metropolis", True),
    "budapest": (True, "value", "four-seasons", "metropolis", True),
    "fukuoka": (True, "moderate", "four-seasons", "coastal", True),
    "philadelphia": (False, "moderate", "four-seasons", "metropolis", True),
    "kathmandu": (False, "value", "warm", "mountain", False),
    "guadalajara": (False, "value", "warm", "metropolis", True),
    "milan": (True, "moderate", "four-seasons", "metropolis", True),
    "amman": (False, "value", "warm", "metropolis", False),
    "tbilisi": (True, "value", "four-seasons", "mountain", True),
    "da-nang": (False, "value", "warm", "coastal", True),
    "austin": (False, "premium", "warm", "metropolis", True),
    "cebu": (False, "value", "warm", "coastal", True),
    "tangier": (False, "value", "warm", "coastal", False),
    "naples": (False, "moderate", "warm", "coastal", False),
    "marseille": (False, "moderate", "warm", "coastal", True),
    "rotterdam": (True, "moderate", "cool", "metropolis", True),
    "turin": (True, "moderate", "four-seasons", "mountain", False),
    "valencia": (True, "moderate", "warm", "coastal", True),
    "krakow": (True, "value", "four-seasons", "metropolis", True),
    "penang": (True, "value", "warm", "coastal", True),
    "seattle": (True, "premium", "cool", "coastal", True),
    "denver": (False, "moderate", "four-seasons", "mountain", True),
    "nashville": (False, "moderate", "four-seasons", "metropolis", True),
    "colombo": (False, "value", "warm", "coastal", True),
    "portland": (True, "moderate", "cool", "metropolis", True),
    "glasgow": (True, "moderate", "cool", "metropolis", False),
    "gothenburg": (True, "premium", "cool", "coastal", True),
    "dublin": (True, "premium", "cool", "metropolis", True),
    "malaga": (True, "moderate", "warm", "coastal", True),
    "manchester": (True, "moderate", "cool", "metropolis", True),
    "antwerp": (True, "moderate", "four-seasons", "metropolis", True),
    "lyon": (True, "moderate", "four-seasons", "metropolis", True),
    "edinburgh": (True, "premium", "cool", "sanctuary", True),
    "toulouse": (True, "moderate", "warm", "metropolis", True),
    "leipzig": (True, "moderate", "four-seasons", "metropolis", True),
    "raleigh": (False, "moderate", "four-seasons", "metropolis", True),
    "bristol": (True, "moderate", "cool", "coastal", True),
    "tel-aviv": (True, "premium", "warm", "coastal", True),
    "panama-city": (False, "moderate", "warm", "coastal", True),
    "minneapolis": (False, "moderate", "four-seasons", "metropolis", True),
    "christchurch": (True, "moderate", "cool", "sanctuary", True),
    "bologna": (True, "moderate", "four-seasons", "metropolis", True),
    "new-orleans": (False, "moderate", "warm", "metropolis", True),
    "san-jose-cr": (False, "moderate", "warm", "metropolis", True),
    "belfast": (True, "moderate", "cool", "coastal", False),
    "bilbao": (True, "moderate", "cool", "coastal", True),
    "san-juan": (False, "moderate", "warm", "coastal", True),
    "thessaloniki": (True, "value", "warm", "coastal", True),
    "pittsburgh": (False, "moderate", "four-seasons", "metropolis", False),
    "valparaiso": (False, "value", "cool", "coastal", False),
    "oaxaca": (True, "value", "warm", "mountain", True),
    "bordeaux": (True, "moderate", "four-seasons", "metropolis", True),
    "porto": (True, "value", "cool", "coastal", True),
    "montpellier": (True, "moderate", "warm", "metropolis", True),
    "wellington": (True, "moderate", "cool", "coastal", True),
    "san-sebastian": (True, "moderate", "cool", "coastal", True),
    "basel": (True, "premium", "four-seasons", "metropolis", True),
    "chiang-mai": (False, "value", "warm", "sanctuary", True),

    # === SANCTUARY (131–218) ===
    "hangzhou": (True, "value", "four-seasons", "sanctuary", False),
    "suzhou": (True, "value", "four-seasons", "sanctuary", False),
    "kunming": (True, "value", "warm", "mountain", False),
    "xiamen": (True, "value", "warm", "coastal", False),
    "perth": (False, "moderate", "warm", "coastal", True),
    "sapporo": (True, "moderate", "four-seasons", "mountain", False),
    "abu-dhabi": (False, "premium", "warm", "coastal", True),
    "kobe": (True, "moderate", "four-seasons", "coastal", False),
    "kyoto": (True, "moderate", "four-seasons", "sanctuary", True),
    "san-diego": (False, "premium", "warm", "coastal", True),
    "montevideo": (True, "moderate", "four-seasons", "coastal", True),
    "lijiang": (True, "value", "four-seasons", "mountain", False),
    "hiroshima": (True, "moderate", "four-seasons", "sanctuary", False),
    "kigali": (False, "value", "warm", "mountain", True),
    "sanya": (False, "value", "warm", "coastal", False),
    "ottawa": (True, "moderate", "four-seasons", "metropolis", True),
    "merida": (True, "value", "warm", "sanctuary", True),
    "cartagena": (False, "value", "warm", "coastal", True),
    "muscat": (False, "moderate", "warm", "coastal", False),
    "oslo": (True, "premium", "cool", "coastal", True),
    "zanzibar": (False, "value", "warm", "coastal", False),
    "agadir": (False, "value", "warm", "coastal", False),
    "jeju": (False, "moderate", "warm", "coastal", True),
    "helsinki": (True, "premium", "cool", "coastal", True),
    "gold-coast": (False, "moderate", "warm", "coastal", True),
    "cuenca": (True, "value", "cool", "mountain", True),
    "pokhara": (False, "value", "warm", "mountain", False),
    "quebec-city": (True, "moderate", "four-seasons", "sanctuary", False),
    "florianopolis": (False, "value", "warm", "coastal", True),
    "udaipur": (False, "value", "warm", "sanctuary", False),
    "palma": (True, "moderate", "warm", "coastal", True),
    "cusco": (True, "value", "cool", "mountain", True),
    "luxor": (False, "value", "warm", "sanctuary", False),
    "sintra": (True, "moderate", "cool", "sanctuary", False),
    "nice": (True, "premium", "warm", "coastal", True),
    "doha": (False, "premium", "warm", "coastal", False),
    "naha": (True, "moderate", "warm", "coastal", False),
    "playa-del-carmen": (False, "moderate", "warm", "coastal", True),
    "ljubljana": (True, "moderate", "four-seasons", "sanctuary", True),
    "puerto-vallarta": (False, "moderate", "warm", "coastal", True),
    "verona": (True, "moderate", "four-seasons", "sanctuary", False),
    "venice": (True, "premium", "four-seasons", "coastal", False),
    "granada": (True, "value", "four-seasons", "mountain", True),
    "geneva": (True, "premium", "four-seasons", "mountain", True),
    "fethiye": (True, "value", "warm", "coastal", True),
    "san-miguel-de-allende": (True, "moderate", "warm", "sanctuary", True),
    "kamakura": (True, "moderate", "four-seasons", "coastal", False),
    "oxford": (True, "premium", "cool", "sanctuary", False),
    "split": (True, "value", "warm", "coastal", True),
    "salzburg": (True, "premium", "four-seasons", "mountain", False),
    "savannah": (True, "moderate", "warm", "coastal", True),
    "cambridge": (True, "premium", "cool", "sanctuary", False),
    "bariloche": (False, "value", "cool", "mountain", False),
    "charleston": (True, "moderate", "warm", "coastal", True),
    "hoi-an": (True, "value", "warm", "coastal", True),
    "bruges": (True, "moderate", "cool", "sanctuary", False),
    "mendoza": (True, "value", "four-seasons", "mountain", True),
    "goa": (False, "value", "warm", "coastal", True),
    "boulder": (True, "premium", "four-seasons", "mountain", True),
    "galle": (True, "value", "warm", "coastal", False),
    "hualien": (True, "value", "warm", "mountain", False),
    "asheville": (False, "moderate", "four-seasons", "mountain", True),
    "bath": (True, "premium", "cool", "sanctuary", False),
    "victoria": (True, "moderate", "cool", "coastal", True),
    "santa-fe": (False, "premium", "four-seasons", "sanctuary", True),
    "santa-barbara": (True, "premium", "warm", "coastal", True),
    "phuket": (False, "value", "warm", "coastal", True),
    "essaouira": (True, "value", "warm", "coastal", True),
    "ubud": (False, "value", "warm", "sanctuary", True),
    "nadi": (False, "moderate", "warm", "coastal", False),
    "koh-samui": (False, "value", "warm", "coastal", True),
    "faro": (True, "value", "warm", "coastal", True),
    "rhodes": (True, "moderate", "warm", "coastal", True),
    "luang-prabang": (True, "value", "warm", "sanctuary", False),
    "krabi": (False, "value", "warm", "coastal", True),
    "el-nido": (False, "value", "warm", "coastal", False),
    "annecy": (True, "premium", "four-seasons", "mountain", False),
    "tulum": (False, "moderate", "warm", "coastal", True),
    "antigua-guatemala": (True, "value", "warm", "mountain", True),
    "palm-springs": (False, "premium", "warm", "sanctuary", False),
    "dubrovnik": (True, "premium", "warm", "coastal", True),
    "papeete": (False, "premium", "warm", "coastal", False),
    "victoria-sc": (True, "premium", "warm", "coastal", False),
    "key-west": (True, "premium", "warm", "coastal", False),
    "santorini": (True, "premium", "warm", "coastal", False),
    "byron-bay": (True, "premium", "warm", "coastal", True),
    "sedona": (False, "premium", "warm", "sanctuary", False),
    "cappadocia": (True, "value", "four-seasons", "sanctuary", False),

    # === HIDDEN-GEM (219–290) ===
    "alexandria": (False, "value", "warm", "coastal", False),
    "durban": (False, "value", "warm", "coastal", False),
    "quito": (False, "value", "cool", "mountain", False),
    "almaty": (True, "value", "four-seasons", "mountain", False),
    "curitiba": (True, "value", "four-seasons", "metropolis", False),
    "tainan": (True, "value", "warm", "sanctuary", False),
    "rabat": (True, "value", "warm", "coastal", False),
    "recife": (False, "value", "warm", "coastal", False),
    "adelaide": (True, "moderate", "four-seasons", "coastal", True),
    "calgary": (False, "moderate", "cool", "mountain", False),
    "yerevan": (True, "value", "four-seasons", "mountain", True),
    "fes": (False, "value", "warm", "sanctuary", False),
    "arequipa": (True, "value", "cool", "mountain", False),
    "jerusalem": (False, "premium", "warm", "sanctuary", False),
    "dali": (True, "value", "warm", "mountain", False),
    "riga": (True, "value", "cool", "coastal", True),
    "tunis": (False, "value", "warm", "coastal", False),
    "palermo": (False, "value", "warm", "coastal", False),
    "kochi": (False, "value", "warm", "coastal", True),
    "salta": (True, "value", "warm", "mountain", False),
    "arusha": (False, "value", "warm", "mountain", False),
    "samarkand": (True, "value", "four-seasons", "sanctuary", False),
    "dresden": (True, "moderate", "four-seasons", "metropolis", False),
    "albuquerque": (False, "moderate", "four-seasons", "mountain", False),
    "tucson": (False, "moderate", "warm", "sanctuary", False),
    "vilnius": (True, "value", "four-seasons", "metropolis", True),
    "kota-kinabalu": (False, "value", "warm", "coastal", False),
    "santa-marta": (False, "value", "warm", "coastal", False),
    "gdansk": (True, "value", "cool", "coastal", True),
    "kanazawa": (True, "moderate", "four-seasons", "sanctuary", False),
    "tallinn": (True, "moderate", "cool", "coastal", True),
    "canberra": (False, "moderate", "four-seasons", "metropolis", False),
    "halifax": (True, "moderate", "cool", "coastal", True),
    "bratislava": (True, "value", "four-seasons", "metropolis", True),
    "nagasaki": (True, "moderate", "four-seasons", "coastal", False),
    "kuching": (True, "value", "warm", "sanctuary", False),
    "windhoek": (False, "value", "warm", "sanctuary", False),
    "utrecht": (True, "premium", "cool", "metropolis", True),
    "yogyakarta": (False, "value", "warm", "sanctuary", False),
    "malmo": (True, "premium", "cool", "coastal", True),
    "nara": (True, "moderate", "four-seasons", "sanctuary", False),
    "bergen": (True, "premium", "cool", "coastal", False),
    "anchorage": (False, "premium", "cool", "coastal", False),
    "haifa": (False, "premium", "warm", "coastal", False),
    "madison": (True, "moderate", "four-seasons", "metropolis", True),
    "strasbourg": (True, "moderate", "four-seasons", "metropolis", True),
    "hobart": (True, "moderate", "cool", "coastal", True),
    "da-lat": (False, "value", "cool", "mountain", True),
    "salt-lake-city": (False, "moderate", "four-seasons", "mountain", True),
    "manama": (False, "moderate", "warm", "coastal", False),
    "guanajuato": (True, "value", "warm", "mountain", False),
    "salalah": (False, "moderate", "warm", "coastal", False),
    "cairns": (False, "moderate", "warm", "coastal", False),
    "port-louis": (False, "moderate", "warm", "coastal", False),
    "heidelberg": (True, "moderate", "four-seasons", "sanctuary", False),
    "siem-reap": (False, "value", "warm", "sanctuary", False),
    "lausanne": (True, "premium", "four-seasons", "mountain", True),
    "dunedin": (True, "moderate", "cool", "coastal", False),
    "kandy": (False, "value", "warm", "mountain", False),
    "funchal": (True, "moderate", "warm", "coastal", True),
    "suva": (False, "moderate", "warm", "coastal", False),
    "galway": (True, "premium", "cool", "coastal", False),
    "chiang-rai": (False, "value", "warm", "mountain", True),
    "tromso": (True, "premium", "cool", "coastal", False),
    "hua-hin": (False, "value", "warm", "coastal", True),
    "chania": (True, "value", "warm", "coastal", True),
    "paraty": (True, "value", "warm", "coastal", False),
    "burlington": (True, "moderate", "four-seasons", "sanctuary", False),
    "puerto-varas": (True, "moderate", "cool", "mountain", False),
    "monterey": (True, "premium", "cool", "coastal", False),
    "kotor": (True, "value", "warm", "coastal", True),
    "punta-del-este": (True, "moderate", "four-seasons", "coastal", False),
}


def main() -> None:
    cities = json.loads(CITIES_PATH.read_text(encoding="utf-8"))
    if len(cities) != 291:
        raise ValueError(f"Expected 291 cities, found {len(cities)}")

    city_ids = {c["id"] for c in cities}
    map_ids = set(CITY_LIFESTYLE.keys())
    missing = sorted(city_ids - map_ids)
    extra = sorted(map_ids - city_ids)
    if missing or extra:
        raise ValueError(f"ID mismatch! missing={missing}, extra={extra}")

    walkable_counts: Counter[bool] = Counter()
    cost_counts: Counter[str] = Counter()
    climate_counts: Counter[str] = Counter()
    terrain_counts: Counter[str] = Counter()
    nomad_counts: Counter[bool] = Counter()

    enriched = []
    for city in cities:
        cid = city["id"]
        walkable_safe, cost_tier, climate_group, terrain, nomad_friendly = CITY_LIFESTYLE[cid]

        assert isinstance(walkable_safe, bool), f"{cid}: walkableSafe must be bool"
        assert cost_tier in VALID_COST, f"{cid}: invalid costTier {cost_tier}"
        assert climate_group in VALID_CLIMATE, f"{cid}: invalid climateGroup {climate_group}"
        assert terrain in VALID_TERRAIN, f"{cid}: invalid terrain {terrain}"
        assert isinstance(nomad_friendly, bool), f"{cid}: nomadFriendly must be bool"

        # Preserve every existing field intact, then append the 5 lifestyle fields
        record = dict(city)
        record["walkableSafe"] = walkable_safe
        record["costTier"] = cost_tier
        record["climateGroup"] = climate_group
        record["terrain"] = terrain
        record["nomadFriendly"] = nomad_friendly
        enriched.append(record)

        walkable_counts[walkable_safe] += 1
        cost_counts[cost_tier] += 1
        climate_counts[climate_group] += 1
        terrain_counts[terrain] += 1
        nomad_counts[nomad_friendly] += 1

    CITIES_PATH.write_text(
        json.dumps(enriched, ensure_ascii=False, separators=(",", ":")),
        encoding="utf-8",
    )

    # Re-read and verify clean JSON parse
    verified = json.loads(CITIES_PATH.read_text(encoding="utf-8"))
    assert len(verified) == 291, f"Post-write count mismatch: {len(verified)}"

    total = len(verified)
    print(f"Successfully enriched {total} destinations in {CITIES_PATH.name}")
    print(
        f"  walkableSafe : true={walkable_counts[True]} ({walkable_counts[True]/total*100:.1f}%), "
        f"false={walkable_counts[False]} ({walkable_counts[False]/total*100:.1f}%)"
    )
    print(
        f"  costTier     : value={cost_counts['value']} ({cost_counts['value']/total*100:.1f}%), "
        f"moderate={cost_counts['moderate']} ({cost_counts['moderate']/total*100:.1f}%), "
        f"premium={cost_counts['premium']} ({cost_counts['premium']/total*100:.1f}%)"
    )
    print(
        f"  climateGroup : warm={climate_counts['warm']} ({climate_counts['warm']/total*100:.1f}%), "
        f"four-seasons={climate_counts['four-seasons']} ({climate_counts['four-seasons']/total*100:.1f}%), "
        f"cool={climate_counts['cool']} ({climate_counts['cool']/total*100:.1f}%)"
    )
    print(
        f"  terrain      : coastal={terrain_counts['coastal']} ({terrain_counts['coastal']/total*100:.1f}%), "
        f"mountain={terrain_counts['mountain']} ({terrain_counts['mountain']/total*100:.1f}%), "
        f"metropolis={terrain_counts['metropolis']} ({terrain_counts['metropolis']/total*100:.1f}%), "
        f"sanctuary={terrain_counts['sanctuary']} ({terrain_counts['sanctuary']/total*100:.1f}%)"
    )
    print(
        f"  nomadFriendly: true={nomad_counts[True]} ({nomad_counts[True]/total*100:.1f}%), "
        f"false={nomad_counts[False]} ({nomad_counts[False]/total*100:.1f}%)"
    )


if __name__ == "__main__":
    main()
