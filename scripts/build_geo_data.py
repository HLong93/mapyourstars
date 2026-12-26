#!/usr/bin/env python3
"""
Build real, verified geographic datasets for MapYourStars:
  1. src/data/worldLand.json        - Lightweight Natural Earth 110m GeoJSON FeatureCollection
  2. src/data/birthplaces.json      - High-coverage global birthplace search index (GeoNames CC BY 4.0)
  3. src/data/relocationCities.json - 500 curated global cities across 6 regions

All HTTP downloads use requests.Session() with trust_env = False.
No fabricated coordinates, populations, or timezones: every record comes from
GeoNames (cities15000.zip, countryInfo.txt, admin1CodesASCII.txt) or world-atlas (Natural Earth 110m).
"""

from __future__ import annotations

import gzip
import io
import json
import math
import re
import unicodedata
import zipfile
from collections import Counter, defaultdict
from pathlib import Path
from typing import Any

import requests

ROOT = Path(__file__).resolve().parent.parent
DATA_DIR = ROOT / "src" / "data"

GEONAMES_CITIES_URLS = [
    "https://download.geonames.org/export/dump/cities15000.zip",
    "http://download.geonames.org/export/dump/cities15000.zip",
]
GEONAMES_COUNTRIES_URLS = [
    "https://download.geonames.org/export/dump/countryInfo.txt",
    "http://download.geonames.org/export/dump/countryInfo.txt",
]
GEONAMES_ADMIN1_URLS = [
    "https://download.geonames.org/export/dump/admin1CodesASCII.txt",
    "http://download.geonames.org/export/dump/admin1CodesASCII.txt",
]
WORLD_ATLAS_COUNTRIES_URL = "https://cdn.jsdelivr.net/npm/world-atlas@2/countries-110m.json"
WORLD_ATLAS_FALLBACK_URL = "https://unpkg.com/world-atlas@2/countries-110m.json"

# Six balanced target regions for relocationCities.json (sum = 500)
REGION_QUOTAS: dict[str, int] = {
    "Europe": 145,
    "Asia-Pacific": 120,
    "North America": 85,
    "Latin America": 65,
    "Middle East": 35,
    "Africa": 50,
}

# ISO 3166-1 alpha-2 -> MapYourStars region
MIDDLE_EAST_CODES = {
    "AE", "BH", "CY", "IL", "IQ", "IR", "JO", "KW", "LB", "OM", "PS", "QA", "SA", "SY", "TR", "YE",
}
NORTH_AMERICA_CODES = {"US", "CA", "BM", "GL", "PM"}
# Note: MX and Central America / Caribbean are grouped under Latin America
LATIN_AMERICA_EXTRA = {"MX"}

# Hand-curated priority cities (GeoNames countryCode, asciiname) across all 6 regions
# Ensures iconic travel, livable, design, cultural, and remote-work hubs always make the 500.
CURATED_PRIORITY: list[tuple[str, str]] = [
    # Europe
    ("PT", "Lisbon"), ("PT", "Porto"), ("PT", "Funchal"), ("PT", "Faro"), ("PT", "Coimbra"), ("PT", "Braga"),
    ("ES", "Barcelona"), ("ES", "Madrid"), ("ES", "Valencia"), ("ES", "Seville"), ("ES", "Malaga"),
    ("ES", "Bilbao"), ("ES", "San Sebastian"), ("ES", "Granada"), ("ES", "Palma"), ("ES", "Las Palmas de Gran Canaria"),
    ("ES", "Santa Cruz de Tenerife"), ("ES", "Alicante"), ("ES", "Cordoba"), ("ES", "Cadiz"), ("ES", "Girona"),
    ("FR", "Paris"), ("FR", "Lyon"), ("FR", "Marseille"), ("FR", "Nice"), ("FR", "Bordeaux"), ("FR", "Toulouse"),
    ("FR", "Strasbourg"), ("FR", "Nantes"), ("FR", "Montpellier"), ("FR", "Lille"), ("FR", "Aix-en-Provence"), ("FR", "Annecy"),
    ("IT", "Rome"), ("IT", "Milan"), ("IT", "Florence"), ("IT", "Venice"), ("IT", "Naples"), ("IT", "Turin"),
    ("IT", "Bologna"), ("IT", "Palermo"), ("IT", "Genoa"), ("IT", "Verona"), ("IT", "Trieste"), ("IT", "Cagliari"), ("IT", "Bari"),
    ("GB", "London"), ("GB", "Edinburgh"), ("GB", "Manchester"), ("GB", "Bristol"), ("GB", "Glasgow"),
    ("GB", "Bath"), ("GB", "Oxford"), ("GB", "Cambridge"), ("GB", "Brighton"), ("GB", "Belfast"), ("GB", "Liverpool"), ("GB", "Cardiff"), ("GB", "York"),
    ("IE", "Dublin"), ("IE", "Cork"), ("IE", "Galway"),
    ("DE", "Berlin"), ("DE", "Munich"), ("DE", "Hamburg"), ("DE", "Frankfurt am Main"), ("DE", "Cologne"),
    ("DE", "Dusseldorf"), ("DE", "Stuttgart"), ("DE", "Leipzig"), ("DE", "Dresden"), ("DE", "Heidelberg"), ("DE", "Freiburg"), ("DE", "Nuremberg"),
    ("NL", "Amsterdam"), ("NL", "Rotterdam"), ("NL", "Utrecht"), ("NL", "The Hague"), ("NL", "Eindhoven"), ("NL", "Groningen"),
    ("BE", "Brussels"), ("BE", "Antwerp"), ("BE", "Ghent"), ("BE", "Bruges"),
    ("CH", "Zurich"), ("CH", "Geneva"), ("CH", "Basel"), ("CH", "Bern"), ("CH", "Lausanne"), ("CH", "Lugano"), ("CH", "Lucerne"),
    ("AT", "Vienna"), ("AT", "Salzburg"), ("AT", "Graz"), ("AT", "Innsbruck"),
    ("SE", "Stockholm"), ("SE", "Gothenburg"), ("SE", "Malmo"), ("SE", "Uppsala"),
    ("NO", "Oslo"), ("NO", "Bergen"), ("NO", "Trondheim"), ("NO", "Tromso"), ("NO", "Stavanger"),
    ("DK", "Copenhagen"), ("DK", "Aarhus"), ("DK", "Odense"),
    ("FI", "Helsinki"), ("FI", "Turku"), ("FI", "Tampere"), ("FI", "Oulu"),
    ("IS", "Reykjavik"),
    ("CZ", "Prague"), ("CZ", "Brno"),
    ("PL", "Warsaw"), ("PL", "Krakow"), ("PL", "Gdansk"), ("PL", "Wroclaw"), ("PL", "Poznan"),
    ("HU", "Budapest"),
    ("RO", "Bucharest"), ("RO", "Cluj-Napoca"), ("RO", "Brasov"), ("RO", "Timisoara"),
    ("BG", "Sofia"), ("BG", "Plovdiv"), ("BG", "Varna"),
    ("GR", "Athens"), ("GR", "Thessaloniki"), ("GR", "Heraklion"), ("GR", "Chania"), ("GR", "Rhodes"),
    ("HR", "Zagreb"), ("HR", "Split"), ("HR", "Dubrovnik"), ("HR", "Zadar"), ("HR", "Rijeka"),
    ("SI", "Ljubljana"),
    ("SK", "Bratislava"),
    ("RS", "Belgrade"), ("RS", "Novi Sad"),
    ("BA", "Sarajevo"),
    ("ME", "Podgorica"),
    ("AL", "Tirana"),
    ("MK", "Skopje"),
    ("EE", "Tallinn"), ("EE", "Tartu"),
    ("LV", "Riga"),
    ("LT", "Vilnius"), ("LT", "Kaunas"),
    ("LU", "Luxembourg"),
    ("MT", "Valletta"), ("MT", "Birkirkara"),
    ("UA", "Kyiv"), ("UA", "Lviv"), ("UA", "Odesa"),
    ("GE", "Tbilisi"), ("GE", "Batumi"),
    ("AM", "Yerevan"),
    ("MD", "Chisinau"),
    ("RU", "Moscow"), ("RU", "Saint Petersburg"),

    # North America
    ("US", "New York City"), ("US", "Los Angeles"), ("US", "San Francisco"), ("US", "Chicago"), ("US", "Seattle"),
    ("US", "Austin"), ("US", "Miami"), ("US", "Boston"), ("US", "Denver"), ("US", "Portland"),
    ("US", "San Diego"), ("US", "Washington"), ("US", "Atlanta"), ("US", "Nashville"), ("US", "New Orleans"),
    ("US", "Philadelphia"), ("US", "Minneapolis"), ("US", "Honolulu"), ("US", "Boulder"), ("US", "Santa Fe"),
    ("US", "Savannah"), ("US", "Charleston"), ("US", "Asheville"), ("US", "Salt Lake City"), ("US", "Phoenix"),
    ("US", "Tucson"), ("US", "Dallas"), ("US", "Houston"), ("US", "Raleigh"), ("US", "Charlotte"),
    ("US", "Pittsburgh"), ("US", "Detroit"), ("US", "Madison"), ("US", "Burlington"), ("US", "Ann Arbor"),
    ("US", "Brooklyn"), ("US", "San Jose"), ("US", "Oakland"), ("US", "Santa Barbara"), ("US", "Sacramento"),
    ("US", "Las Vegas"), ("US", "Palm Springs"), ("US", "Anchorage"), ("US", "Boise"), ("US", "Tampa"),
    ("US", "St. Petersburg"), ("US", "Orlando"), ("US", "San Antonio"), ("US", "Kansas City"), ("US", "St. Louis"),
    ("US", "Cincinnati"), ("US", "Cleveland"), ("US", "Columbus"), ("US", "Baltimore"), ("US", "Richmond"),
    ("US", "Providence"), ("US", "Indianapolis"), ("US", "Milwaukee"), ("US", "Omaha"), ("US", "Albuquerque"),
    ("US", "Missoula"), ("US", "Bend"), ("US", "Bellingham"), ("US", "Eugene"), ("US", "Monterey"),
    ("CA", "Toronto"), ("CA", "Vancouver"), ("CA", "Montreal"), ("CA", "Calgary"), ("CA", "Ottawa"),
    ("CA", "Quebec"), ("CA", "Victoria"), ("CA", "Halifax"), ("CA", "Edmonton"), ("CA", "Winnipeg"),
    ("CA", "Kelowna"), ("CA", "Hamilton"), ("CA", "Waterloo"), ("CA", "St. John's"), ("CA", "Saskatoon"),
    ("CA", "Kingston"), ("CA", "London"),
    ("GL", "Nuuk"), ("BM", "Hamilton"),

    # Latin America
    ("MX", "Mexico City"), ("MX", "Guadalajara"), ("MX", "Monterrey"), ("MX", "Oaxaca"), ("MX", "Merida"),
    ("MX", "Playa del Carmen"), ("MX", "Puerto Vallarta"), ("MX", "San Miguel de Allende"), ("MX", "Queretaro"),
    ("MX", "Puebla"), ("MX", "Cancun"), ("MX", "Tijuana"), ("MX", "Tulum"), ("MX", "Ensenada"), ("MX", "La Paz"),
    ("MX", "Guanajuato"), ("MX", "Cuernavaca"), ("MX", "San Cristobal de las Casas"),
    ("BR", "Sao Paulo"), ("BR", "Rio de Janeiro"), ("BR", "Florianopolis"), ("BR", "Curitiba"), ("BR", "Belo Horizonte"),
    ("BR", "Salvador"), ("BR", "Recife"), ("BR", "Porto Alegre"), ("BR", "Brasilia"), ("BR", "Fortaleza"),
    ("AR", "Buenos Aires"), ("AR", "Cordoba"), ("AR", "Mendoza"), ("AR", "Rosario"), ("AR", "San Carlos de Bariloche"), ("AR", "Salta"),
    ("CO", "Medellin"), ("CO", "Bogota"), ("CO", "Cartagena"), ("CO", "Cali"), ("CO", "Santa Marta"), ("CO", "Barranquilla"),
    ("CL", "Santiago"), ("CL", "Valparaiso"), ("CL", "Vina del Mar"), ("CL", "Concepcion"), ("CL", "Puerto Montt"),
    ("PE", "Lima"), ("PE", "Cusco"), ("PE", "Arequipa"),
    ("UY", "Montevideo"), ("UY", "Punta del Este"),
    ("EC", "Quito"), ("EC", "Cuenca"), ("EC", "Guayaquil"),
    ("CR", "San Jose"), ("CR", "Liberia"),
    ("PA", "Panama City"),
    ("GT", "Guatemala City"), ("GT", "Antigua Guatemala"),
    ("BO", "La Paz"), ("BO", "Santa Cruz de la Sierra"),
    ("PY", "Asuncion"),
    ("DO", "Santo Domingo"),
    ("PR", "San Juan"),
    ("CU", "Havana"),
    ("JM", "Kingston"),
    ("BS", "Nassau"),
    ("BB", "Bridgetown"),
    ("SV", "San Salvador"),
    ("NI", "Managua"),
    ("HN", "Tegucigalpa"),
    ("VE", "Caracas"),
    ("TT", "Port of Spain"),
    ("AW", "Oranjestad"),

    # Asia-Pacific (balanced across East Asia, SE Asia, South Asia, Central Asia & Oceania; < 120 curated)
    ("JP", "Tokyo"), ("JP", "Kyoto"), ("JP", "Osaka"), ("JP", "Fukuoka"), ("JP", "Sapporo"),
    ("JP", "Yokohama"), ("JP", "Nagoya"), ("JP", "Kobe"), ("JP", "Naha"), ("JP", "Kanazawa"),
    ("JP", "Hiroshima"), ("JP", "Sendai"),
    ("KR", "Seoul"), ("KR", "Busan"), ("KR", "Jeju City"), ("KR", "Incheon"), ("KR", "Daegu"),
    ("CN", "Shanghai"), ("CN", "Beijing"), ("CN", "Shenzhen"), ("CN", "Guangzhou"), ("CN", "Chengdu"),
    ("CN", "Hangzhou"), ("CN", "Xiamen"), ("CN", "Suzhou"), ("CN", "Nanjing"), ("CN", "Qingdao"),
    ("CN", "Xi'an"), ("CN", "Chongqing"), ("CN", "Kunming"), ("CN", "Dalian"), ("CN", "Wuhan"),
    ("CN", "Sanya"),
    ("HK", "Hong Kong"), ("MO", "Macau"),
    ("TW", "Taipei"), ("TW", "Kaohsiung"), ("TW", "Taichung"), ("TW", "Tainan"),
    ("AU", "Sydney"), ("AU", "Melbourne"), ("AU", "Brisbane"), ("AU", "Perth"), ("AU", "Adelaide"),
    ("AU", "Canberra"), ("AU", "Hobart"), ("AU", "Gold Coast"), ("AU", "Cairns"), ("AU", "Darwin"),
    ("NZ", "Auckland"), ("NZ", "Wellington"), ("NZ", "Christchurch"), ("NZ", "Queenstown"), ("NZ", "Dunedin"),
    ("FJ", "Suva"), ("PF", "Papeete"), ("NC", "Noumea"),
    ("SG", "Singapore"),
    ("MY", "Kuala Lumpur"), ("MY", "George Town"), ("MY", "Johor Bahru"), ("MY", "Kota Kinabalu"), ("MY", "Kuching"),
    ("TH", "Bangkok"), ("TH", "Chiang Mai"), ("TH", "Phuket"), ("TH", "Pattaya"), ("TH", "Krabi"), ("TH", "Hua Hin"),
    ("VN", "Ho Chi Minh City"), ("VN", "Hanoi"), ("VN", "Da Nang"), ("VN", "Nha Trang"), ("VN", "Hoi An"),
    ("ID", "Jakarta"), ("ID", "Denpasar"), ("ID", "Ubud"), ("ID", "Yogyakarta"), ("ID", "Bandung"), ("ID", "Surabaya"),
    ("PH", "Manila"), ("PH", "Cebu City"), ("PH", "Davao"), ("PH", "Makati City"), ("PH", "Baguio"),
    ("KH", "Phnom Penh"), ("KH", "Siem Reap"),
    ("LA", "Vientiane"), ("LA", "Luang Prabang"),
    ("MM", "Yangon"),
    ("IN", "Mumbai"), ("IN", "Bengaluru"), ("IN", "New Delhi"), ("IN", "Chennai"), ("IN", "Hyderabad"),
    ("IN", "Pune"), ("IN", "Kolkata"), ("IN", "Jaipur"), ("IN", "Kochi"), ("IN", "Udaipur"), ("IN", "Ahmedabad"), ("IN", "Chandigarh"),
    ("LK", "Colombo"), ("LK", "Kandy"),
    ("NP", "Kathmandu"), ("NP", "Pokhara"),
    ("BD", "Dhaka"),
    ("PK", "Karachi"), ("PK", "Lahore"), ("PK", "Islamabad"),
    ("MV", "Male"),
    ("KZ", "Almaty"), ("KZ", "Astana"),
    ("UZ", "Tashkent"), ("UZ", "Samarkand"),
    ("MN", "Ulaanbaatar"),

    # Middle East
    ("AE", "Dubai"), ("AE", "Abu Dhabi"), ("AE", "Sharjah"),
    ("QA", "Doha"),
    ("OM", "Muscat"), ("OM", "Salalah"),
    ("BH", "Manama"),
    ("KW", "Kuwait City"),
    ("SA", "Riyadh"), ("SA", "Jeddah"), ("SA", "Al Khobar"), ("SA", "Medina"),
    ("IL", "Tel Aviv"), ("IL", "Jerusalem"), ("IL", "Haifa"),
    ("JO", "Amman"), ("JO", "Aqaba"),
    ("LB", "Beirut"),
    ("CY", "Limassol"), ("CY", "Nicosia"), ("CY", "Paphos"), ("CY", "Larnaca"),
    ("TR", "Istanbul"), ("TR", "Izmir"), ("TR", "Antalya"), ("TR", "Ankara"), ("TR", "Bodrum"), ("TR", "Fethiye"), ("TR", "Bursa"), ("TR", "Trabzon"),
    ("AZ", "Baku"),
    ("IR", "Tehran"), ("IR", "Isfahan"), ("IR", "Shiraz"),
    ("IQ", "Baghdad"), ("IQ", "Erbil"),

    # Africa
    ("ZA", "Cape Town"), ("ZA", "Johannesburg"), ("ZA", "Durban"), ("ZA", "Pretoria"), ("ZA", "Port Elizabeth"), ("ZA", "Stellenbosch"),
    ("MA", "Marrakech"), ("MA", "Casablanca"), ("MA", "Rabat"), ("MA", "Tangier"), ("MA", "Essaouira"), ("MA", "Fes"), ("MA", "Agadir"),
    ("EG", "Cairo"), ("EG", "Alexandria"), ("EG", "Hurghada"), ("EG", "Luxor"), ("EG", "Sharm el-Sheikh"),
    ("TN", "Tunis"), ("TN", "Sousse"),
    ("DZ", "Algiers"),
    ("KE", "Nairobi"), ("KE", "Mombasa"), ("KE", "Kisumu"),
    ("TZ", "Dar es Salaam"), ("TZ", "Zanzibar"), ("TZ", "Arusha"),
    ("NG", "Lagos"), ("NG", "Abuja"), ("NG", "Port Harcourt"),
    ("GH", "Accra"), ("GH", "Kumasi"),
    ("RW", "Kigali"),
    ("ET", "Addis Ababa"),
    ("SN", "Dakar"),
    ("MU", "Port Louis"),
    ("SC", "Victoria"),
    ("NA", "Windhoek"),
    ("BW", "Gaborone"),
    ("UG", "Kampala"),
    ("CI", "Abidjan"),
    ("CM", "Douala"), ("CM", "Yaounde"),
    ("AO", "Luanda"),
    ("MZ", "Maputo"),
    ("ZM", "Lusaka"),
    ("ZW", "Harare"),
    ("MG", "Antananarivo"),
    ("CV", "Praia"),
    ("RE", "Saint-Denis"),
    ("BF", "Ouagadougou"),
    ("ML", "Bamako"),
    ("GM", "Banjul"),
    ("BJ", "Cotonou"),
]

# Bespoke concise taglines and highlights for flagship global destinations (100% original editorial copy)
BESPOKE_CITY_COPY: dict[tuple[str, str], tuple[str, list[str]]] = {
    ("PT", "Lisbon"): ("Atlantic light, tiled hillsides, and unhurried café rhythm.", ["Walkable historic quarters", "Strong creative & remote-work scene", "Mild coastal winters"]),
    ("PT", "Porto"): ("Granite riverbanks, cellar heritage, and focused studio energy.", ["Douro riverside architecture", "Compact historic center", "Independent arts community"]),
    ("ES", "Barcelona"): ("Modernist avenues meeting Mediterranean sea air and late dinners.", ["Architectural landmarks", "Beach-to-city accessibility", "Year-round cultural calendar"]),
    ("ES", "Madrid"): ("Sunlit plazas, world-class museums, and generous evening life.", ["Major art institutions", "Connected rail hub", "Distinctive neighborhood culture"]),
    ("ES", "Valencia"): ("Parkland boulevards, citrus groves, and calm coastal pace.", ["Converted riverbed greenway", "Cycling-friendly layout", "Historic market traditions"]),
    ("FR", "Paris"): ("Classical boulevards shaped for conversation, literature, and visual craft.", ["Iconic museum density", "Café & literary heritage", "Walkable left-to-right banks"]),
    ("FR", "Nice"): ("Mediterranean bay light framed by pastel facades and coastal hills.", ["Promenade sea views", "Cross-border Riviera access", "Year-round outdoor living"]),
    ("FR", "Lyon"): ("Two rivers, silk-weaving roots, and celebrated regional gastronomy.", ["UNESCO old town passages", "Culinary craftsmanship", "Central European rail links"]),
    ("IT", "Rome"): ("Layered antiquity where daily errands pass through centuries of stone.", ["Living classical architecture", "Expressive piazza life", "Rich regional foodways"]),
    ("IT", "Milan"): ("Tailored precision, industrial design weeks, and northern rail reach.", ["Fashion & design capital", "Alpine & lake proximity", "Contemporary gallery scene"]),
    ("IT", "Florence"): ("Compact Renaissance geometry steeped in craft ateliers and hill views.", ["Art & sculpture heritage", "Pedestrian historic core", "Tuscan countryside access"]),
    ("IT", "Venice"): ("Car-free lagoon silence, reflective light, and maritime craftsmanship.", ["Canal-based urban rhythm", "Biennale art heritage", "Slow-walking scale"]),
    ("GB", "London"): ("Global crossroads of publishing, theater, finance, and verdant parks.", ["World-leading museums", "Diverse neighborhood villages", "Direct global connections"]),
    ("GB", "Edinburgh"): ("Volcanic ridgelines, stone closes, and a prized festival calendar.", ["Dramatic northern skyline", "Literary & university roots", "Easy Highland access"]),
    ("IE", "Dublin"): ("Storytelling pubs, coastal bays, and Georgian brick squares.", ["Literary tradition", "International tech corridor", "Walkable riverfront"]),
    ("DE", "Berlin"): ("Experimental studios, wide parklands, and candid modern history.", ["Independent music & arts", "Generous green spaces", "Affordable creative infrastructure"]),
    ("DE", "Munich"): ("Alpine foothill clarity paired with beer gardens and engineering rigor.", ["Isar riverfront parks", "Strong research economy", "Direct mountain access"]),
    ("NL", "Amsterdam"): ("Concentric canals, cycling ease, and intimate golden-age facades.", ["Bicycle-first urban design", "Museum quarter density", "International English fluency"]),
    ("CH", "Zurich"): ("Lakefront stillness, mountain horizons, and precise civic order.", ["Clean swimming lakes", "Punctual rail network", "High craft standards"]),
    ("CH", "Geneva"): ("Diplomatic crossroads framed by Lake Geneva and high alpine peaks.", ["International institutions", "Lakefront promenades", "Multilingual cultural life"]),
    ("AT", "Vienna"): ("Grand coffeehouses, chamber music halls, and graceful civic parks.", ["Musical & architectural legacy", "High public transit quality", "Measured everyday pace"]),
    ("SE", "Stockholm"): ("Archipelago waterlines linking fourteen islands of Nordic design.", ["Waterfront beauty across islands", "Seasonal light contrasts", "Minimalist design culture"]),
    ("NO", "Oslo"): ("Fjord swims, timber saunas, and forested hills minutes from town.", ["Immediate fjord & forest access", "Contemporary Nordic architecture", "Strong civic design"]),
    ("DK", "Copenhagen"): ("Harbor baths, calm bike lanes, and thoughtful everyday aesthetics.", ["World-class cycling network", "Innovative culinary scene", "Human-scaled waterfront"]),
    ("FI", "Helsinki"): ("Baltic clarity, public sauna culture, and bold functionalist design.", ["Design district energy", "Archipelago ferry access", "Calm library & civic spaces"]),
    ("IS", "Reykjavik"): ("Sub-Arctic horizons, geothermal pools, and inventive northern music.", ["Geothermal swimming culture", "Dramatic light seasons", "Close-knit creative scene"]),
    ("CZ", "Prague"): ("Spires, stone bridges, and deep central-European café roots.", ["Intact historic core", "Classical & film heritage", "Central rail crossroads"]),
    ("PL", "Krakow"): ("Medieval market squares energized by university and book culture.", ["Walkable old town", "Rich academic traditions", "Vibrant courtyard cafés"]),
    ("HU", "Budapest"): ("Thermal bathhouses straddling the Danube's contrasting hill and plain banks.", ["Historic thermal culture", "Grand boulevard architecture", "Expressive music scene"]),
    ("GR", "Athens"): ("Marble acropolis silhouettes over lively neoclassical tavernas.", ["Classical heritage sites", "Island ferry gateway", "Warm outdoor evenings"]),
    ("HR", "Split"): ("Adriatic harbor life built directly within ancient limestone walls.", ["Living Roman palace core", "Clear coastal swimming", "Island-hopping access"]),
    ("HR", "Dubrovnik"): ("Fortified cliffside stone meeting deep Adriatic horizons.", ["Walled maritime heritage", "Dramatic coastal views", "Compact walkable center"]),
    ("SI", "Ljubljana"): ("Car-free riverbanks, castle hill views, and Alpine proximity.", ["Pedestrian center", "Green European capital ethos", "Easy Adriatic & Alp reach"]),
    ("EE", "Tallinn"): ("Medieval spires fused smoothly with digital-first civic life.", ["Preserved walled old town", "Digital infrastructure", "Baltic ferry links"]),
    ("GE", "Tbilisi"): ("Sulfur baths, carved balconies, and mountain-framed hospitality.", ["Distinctive vernacular architecture", "Deep culinary & wine roots", "Growing arts community"]),
    ("US", "New York City"): ("Vertical ambition, five distinct boroughs, and relentless cultural breadth.", ["Unmatched arts & theater", "Global culinary diversity", "24-hour transit network"]),
    ("US", "Los Angeles"): ("Pacific haze, canyon trails, and sprawling creative industries.", ["Film, music & design hubs", "Year-round coastal outdoors", "Distinct neighborhood enclaves"]),
    ("US", "San Francisco"): ("Steep fog-swept hills overlooking a dramatic Pacific bay.", ["Iconic bay topography", "Innovation & tech heritage", "Compact walkable districts"]),
    ("US", "Chicago"): ("Lakefront skylines forged by pioneering architecture and blues history.", ["Landmark architectural grid", "Expansive lakefront trail", "Deep theater & comedy roots"]),
    ("US", "Seattle"): ("Evergreen evergreens, saltwater ferries, and moody coffee culture.", ["Puget Sound & mountain views", "Independent music heritage", "Strong engineering base"]),
    ("US", "Austin"): ("Live music venues, spring-fed swimming holes, and warm hill country.", ["Creative & startup ecosystem", "Outdoor trail & lake culture", "Casual neighborhood spirit"]),
    ("US", "Miami"): ("Tropical light, Art Deco lines, and vibrant transatlantic exchange.", ["Latin American gateway", "Bold art & design districts", "Coastal winter warmth"]),
    ("US", "Boston"): ("Historic brick streets anchored by universities and harbor breezes.", ["Dense academic institutions", "Walkable historic neighborhoods", "Four-season New England pace"]),
    ("US", "Denver"): ("High-plains sunshine beneath a broad Rocky Mountain front.", ["300-day sunny reputation", "Immediate mountain recreation", "Growing urban trail system"]),
    ("US", "Portland"): ("Bridge-linked river quarters known for independent makers and forests.", ["Forested urban parks", "Craft food & book culture", "Bike-friendly neighborhoods"]),
    ("US", "New Orleans"): ("Brass acoustics, cast-iron balconies, and deeply rooted culinary craft.", ["Living jazz & music legacy", "Distinctive regional cuisine", "Story-rich historic wards"]),
    ("US", "Santa Fe"): ("High-desert adobe calm, clear skies, and enduring visual arts.", ["Adobe architectural harmony", "Gallery & craft traditions", "Crisp high-altitude light"]),
    ("US", "Honolulu"): ("Pacific trade winds balancing volcanic ridges with urban convenience.", ["Year-round ocean access", "Blended island heritage", "Dramatic mountain backdrop"]),
    ("CA", "Toronto"): ("Multicultural neighborhoods bordering a vast northern inland sea.", ["Remarkable global diversity", "Film & arts festivals", "Island ferry escapes"]),
    ("CA", "Vancouver"): ("Glassy towers framed immediately by rainforest peaks and Pacific tide.", ["Sea-to-sky outdoor access", "Mild coastal climate", "Vibrant Pacific Rim cuisine"]),
    ("CA", "Montreal"): ("Bilingual brick quarters blending café culture with bold winter festivals.", ["Strong arts & music scene", "Distinctive urban parks", "Vibrant seasonal calendar"]),
    ("MX", "Mexico City"): ("Tree-lined avenues, rich murals, and high-valley culinary innovation.", ["Exceptional museum & art depth", "Leafy walkable colonias", "World-renowned food culture"]),
    ("MX", "Oaxaca"): ("Highland valleys rooted in mezcal craft, textiles, and vivid color.", ["Indigenous craft heritage", "Celebrated regional gastronomy", "Intimate colonial center"]),
    ("MX", "Merida"): ("Limestone courtyards, warm evenings, and calm Yucatan traditions.", ["Peaceful historic plazas", "Cenote & Gulf proximity", "Strong regional identity"]),
    ("BR", "Rio de Janeiro"): ("Granite peaks plunging into Atlantic surf beside exuberant street music.", ["Unrivaled natural drama", "Outdoor beach culture", "Musical & dance heritage"]),
    ("BR", "Sao Paulo"): ("Energetic metropolis of modernist towers, galleries, and global kitchens.", ["Major contemporary art scene", "Rich culinary cross-currents", "Creative & business core"]),
    ("BR", "Florianopolis"): ("Island lagoons, Atlantic surf breaks, and relaxed southern rhythm.", ["40+ distinct beaches", "Growing remote-work hub", "Lush coastal hills"]),
    ("AR", "Buenos Aires"): ("Grand bookstores, shaded jacarandas, and spirited late-night debates.", ["Historic café & literary life", "Expressive tango & arts", "Distinctive barrio character"]),
    ("CO", "Medellin"): ("Eternal-spring valley ringed by green peaks and community-led transit.", ["Mild year-round climate", "Vibrant hillside neighborhoods", "Active remote-work scene"]),
    ("CO", "Cartagena"): ("Sun-warmed colonial walls beside Caribbean trade winds and rhythm.", ["UNESCO walled old city", "Coastal music traditions", "Bold color & light"]),
    ("CL", "Santiago"): ("Andean snowlines framing a modern capital of wine valleys and literature.", ["Dramatic mountain backdrop", "Easy Pacific & wine access", "Extensive metro network"]),
    ("PE", "Lima"): ("Pacific clifftops paired with one of the world's great culinary capitals.", ["Celebrated coastal gastronomy", "Oceanfront boardwalk parks", "Layered historic heritage"]),
    ("PE", "Cusco"): ("High-Andean stone masonry echoing centuries of astronomical craft.", ["Inca & colonial architecture", "Gateway to Sacred Valley", "Deep highland traditions"]),
    ("UY", "Montevideo"): ("Unrushed rambla coastline steeped in mate rituals and quiet elegance.", ["Long oceanfront promenade", "Measured coastal lifestyle", "Historic theater & café roots"]),
    ("JP", "Tokyo"): ("Quiet residential lanes interlaced with precision transit and neon craft.", ["Extraordinary neighborhood variety", "Precision rail network", "Global design & culinary craft"]),
    ("JP", "Kyoto"): ("Timber machiya townhouses, mossy temple gardens, and seasonal stillness.", ["Historic shrine & garden legacy", "Traditional craft workshops", "Four distinct seasonal shifts"]),
    ("JP", "Osaka"): ("Warm street hospitality, waterfront energy, and fearless everyday dining.", ["Renowned street-food culture", "Easy Kansai regional hub", "Relaxed, candid local spirit"]),
    ("JP", "Fukuoka"): ("Compact coastal gateway celebrated for ramen stalls and startup ease.", ["Airport-to-center convenience", "Lively yatai night stalls", "Gateway to Kyushu nature"]),
    ("JP", "Sapporo"): ("Wide northern grid opening quickly to powder snow and cool summers.", ["Crisp seasonal contrasts", "Rich northern farm cuisine", "Walkable central park spine"]),
    ("KR", "Seoul"): ("Mountain-ringed capital blending historic palaces with late-night vitality.", ["Palace-to-tower contrasts", "World-class transit & cafés", "Dynamic design & tech energy"]),
    ("KR", "Busan"): ("Layered harbor hills uniting temple cliffs with lively sandy coves.", ["Coastal temple scenery", "Seafood market heritage", "Balanced seaside pace"]),
    ("CN", "Shanghai"): ("Tree-lined former concessions facing dramatic riverfront silhouettes.", ["Art Deco lane-house heritage", "Contemporary gallery scene", "Global coastal crossroads"]),
    ("CN", "Beijing"): ("Imperial geometry, quiet hutong courtyards, and deep literary roots.", ["Monuments of classical history", "Vibrant courtyard neighborhoods", "Rich museum & arts breadth"]),
    ("CN", "Chengdu"): ("Tea-house patience, bamboo parks, and fearless Sichuan flavor.", ["Laid-back teahouse culture", "Celebrated regional cuisine", "Gateway to western highlands"]),
    ("CN", "Hangzhou"): ("Misty lakeside causeways framed by tea terraces and refined craft.", ["Historic West Lake vistas", "Longjing tea hills", "Flourishing digital economy"]),
    ("CN", "Shenzhen"): ("Young coastal metropolis built for rapid prototyping and green parks.", ["Hardware & design ecosystem", "Expansive coastal greenways", "Seamless bay connections"]),
    ("CN", "Hong Kong"): ("Harbor peaks rising sharply over dense neon markets and island trails.", ["Dramatic skyline topography", "Accessible coastal hiking", "Layered East-West heritage"]),
    ("TW", "Taipei"): ("Steaming night markets ringed by misty hot-spring peaks and warm cafés.", ["Convenient MRT & trail access", "Independent book & café culture", "Welcoming everyday pace"]),
    ("SG", "Singapore"): ("Equatorial garden engineering linking heritage shophouses with global transit.", ["Lush biophilic urbanism", "Hawker heritage dining", "Direct Asia-Pacific hub"]),
    ("TH", "Bangkok"): ("Gilded riverside temples pulsing beside inventive street food and galleries.", ["Expressive culinary energy", "Layered canal & temple life", "Major regional air hub"]),
    ("TH", "Chiang Mai"): ("Moat-rimmed northern sanctuary of mountain air, temples, and quiet studios.", ["Digital-nomad café network", "Artisan craft traditions", "Close mountain forest trails"]),
    ("VN", "Ho Chi Minh City"): ("Scooter-lit avenues, sunlit alley cafés, and forward-leaning energy.", ["Vibrant café & roastery culture", "Historic French-era facades", "Fast-evolving creative scene"]),
    ("VN", "Hanoi"): ("Lakeside banyan shade, historic guild streets, and lyrical morning calm.", ["Atmospheric old quarter lanes", "Rich literary & café roots", "Distinct seasonal rhythms"]),
    ("VN", "Da Nang"): ("Broad Pacific sands flanked by marble hills and calm coastal roads.", ["Easy beach-to-mountain layout", "Modern coastal infrastructure", "Close to historic Hoi An"]),
    ("ID", "Ubud"): ("Terraced rice valleys, carved stone courtyards, and contemplative arts.", ["Traditional craft & dance roots", "Lush tropical inland terrain", "Reflective studio atmosphere"]),
    ("ID", "Denpasar"): ("Island crossroads connecting southern surf coasts with Balinese ceremony.", ["Coastal temple heritage", "Global remote-work community", "Tropical year-round warmth"]),
    ("MY", "Kuala Lumpur"): ("Monsoon canopies wrapping heritage markets beneath dramatic skyline spires.", ["Multicultural culinary breadth", "Connected Asian hub", "Leafy urban pockets"]),
    ("MY", "George Town"): ("Peranakan shophouses, coastal breezes, and revered hawker alleys.", ["UNESCO architectural fabric", "Renowned street cuisine", "Walkable heritage core"]),
    ("IN", "Mumbai"): ("Arabian Sea promenades driving cinema, literature, and coastal ambition.", ["Art Deco waterfront lines", "Historic rail & film legacy", "Expansive culinary variety"]),
    ("IN", "Bengaluru"): ("Canopy-shaded boulevards energizing India's research and café culture.", ["Temperate plateau climate", "Thriving tech & design scene", "Historic garden parks"]),
    ("IN", "Jaipur"): ("Sandstone courtyards, astronomical observatories, and enduring textile arts.", ["Historic palace craftsmanship", "Active artisan workshops", "Desert horizon light"]),
    ("AU", "Sydney"): ("Sculpted saltwater harbor linking coastal walks with vibrant villages.", ["Iconic harbor topography", "Ocean-to-city trail network", "Bright outdoor café life"]),
    ("AU", "Melbourne"): ("Laneway espresso culture, bookshops, and four seasons in an afternoon.", ["Rich independent arts scene", "Extensive tram network", "Renowned coffee & dining"]),
    ("AU", "Perth"): ("Sun-drenched Indian Ocean beaches meeting calm western sky horizons.", ["Clean coastal light", "Expansive river & park system", "Relaxed outdoor cadence"]),
    ("NZ", "Auckland"): ("Twin harbors dotted with volcanic cones and sailing horizons.", ["Dual-ocean waterfront access", "Volcanic ridge viewpoints", "Outdoor coastal lifestyle"]),
    ("NZ", "Wellington"): ("Wind-swept harbor amphitheater prized for film craft and local roasters.", ["Compact walkable arts core", "Lush green belt trails", "Independent cinema heritage"]),
    ("NZ", "Queenstown"): ("Glacial lake stillness framed cleanly by dramatic southern alpine ridges.", ["High-alpine scenery", "Four-season outdoor focus", "Intimate mountain town scale"]),
    ("AE", "Dubai"): ("Desert horizon engineering uniting global flight paths with winter sun.", ["Major intercontinental hub", "Contemporary architectural icons", "Warm coastal winter months"]),
    ("AE", "Abu Dhabi"): ("Calm lagoon islands pairing monumental museums with coastal stillness.", ["Major cultural district", "Wide seaside corniche", "Sunlit winter climate"]),
    ("QA", "Doha"): ("Curved sandstone geometry rising along quiet Persian Gulf waters.", ["Striking museum architecture", "Waterfront corniche paths", "Global air connector"]),
    ("OM", "Muscat"): ("Low-rise whitewashed coves resting against rugged ochre mountains.", ["Preserved traditional skyline", "Dramatic wadi & sea access", "Calm Gulf atmosphere"]),
    ("TR", "Istanbul"): ("Minarets and ferries stitching two continents across the Bosphorus.", ["Unrivaled historic crossroads", "Vibrant ferry & bazaar life", "Layered culinary traditions"]),
    ("TR", "Izmir"): ("Aegean bay promenades known for olive oil kitchens and open pace.", ["Sea-breeze waterfront life", "Close to ancient ruins", "Laid-back Aegean rhythm"]),
    ("IL", "Tel Aviv"): ("Bauhaus balconies bordering sunlit Mediterranean beaches and bike lanes.", ["White City modernist fabric", "Active coastal boardwalk", "Dynamic design & tech scene"]),
    ("JO", "Amman"): ("Limestone hillsides layered with Roman stone and contemporary cafés.", ["Warm hillside hospitality", "Rich Levantine culinary roots", "Gateway to desert heritage"]),
    ("CY", "Limassol"): ("Mediterranean harbor promenade balancing relaxed pace with island links.", ["Long coastal boardwalk", "Mild sunny winters", "Cross-regional access"]),
    ("ZA", "Cape Town"): ("Table Mountain cliffs plunging into twin-ocean coves and vineyards.", ["Unmatched coastal geography", "Strong design & wine culture", "Bright southern light"]),
    ("MA", "Marrakech"): ("Ochre courtyard riads, palm gardens, and high Atlas silhouettes.", ["Artisan craft & design legacy", "Sensory medina architecture", "Mountain & desert proximity"]),
    ("MA", "Tangier"): ("Strait-side white terraces overlooking Europe across Atlantic-Med tides.", ["Literary crossroads heritage", "Dramatic coastal light", "Historic casbah lanes"]),
    ("MA", "Essaouira"): ("Trade-wind ramparts, blue fishing boats, and relaxed Atlantic soundscapes.", ["Walkable walled medina", "Ocean-breeze climate", "Artisan & music community"]),
    ("EG", "Cairo"): ("Monumental Nile horizons humming with timeless craft and night cafés.", ["Deepest classical legacy", "Island & riverfront districts", "Vibrant contemporary arts"]),
    ("KE", "Nairobi"): ("Highland breeze capital where acacia parks border innovative studios.", ["Mild equatorial elevation", "Urban wildlife park access", "Growing East African tech hub"]),
    ("RW", "Kigali"): ("Green rolling hills prized for cleanliness, calm streets, and civic poise.", ["Lush hilly topography", "Emerging creative & tech scene", "Temperate highland weather"]),
    ("GH", "Accra"): ("Atlantic coastline pulsing with contemporary art, music, and warm energy.", ["Coastal creative diaspora hub", "Dynamic music & craft scene", "Year-round tropical warmth"]),
    ("SN", "Dakar"): ("Westernmost peninsula framed by ocean breezes and luminous art scenes.", ["Biennale & visual arts legacy", "Atlantic cliff coastlines", "Vibrant musical rhythm"]),
    ("MU", "Port Louis"): ("Volcanic island peaks framing multicultural markets and turquoise lagoons.", ["Blend of island traditions", "Lush tropical topography", "Calm Indian Ocean pace"]),
}


def make_session() -> requests.Session:
    s = requests.Session()
    s.trust_env = False
    s.headers.update({"User-Agent": "MapYourStars-DataPipeline/1.0 (+https://mapyourstars.com)"})
    return s


def slugify(text: str) -> str:
    norm = unicodedata.normalize("NFKD", text).encode("ascii", "ignore").decode("ascii")
    norm = norm.lower().strip()
    norm = re.sub(r"[^a-z0-9]+", "-", norm).strip("-")
    return norm or "city"


def decode_topojson_to_geojson(topo: dict[str, Any], obj_name: str = "countries") -> dict[str, Any]:
    """Decode a TopoJSON Topology object into a lightweight GeoJSON FeatureCollection."""
    transform = topo.get("transform")
    raw_arcs = topo["arcs"]

    def decode_arc(arc_pts: list[list[float]]) -> list[list[float]]:
        if not transform:
            return [[round(p[0], 2), round(p[1], 2)] for p in arc_pts]
        sx, sy = transform["scale"]
        tx, ty = transform["translate"]
        x = 0.0
        y = 0.0
        out: list[list[float]] = []
        for dx, dy in arc_pts:
            x += dx
            y += dy
            lon = round(x * sx + tx, 2)
            lat = round(y * sy + ty, 2)
            # Clamp slightly out-of-range rounding artifacts
            if lon > 180:
                lon = 180.0
            elif lon < -180:
                lon = -180.0
            if lat > 90:
                lat = 90.0
            elif lat < -90:
                lat = -90.0
            out.append([lon, lat])
        return out

    decoded_arcs = [decode_arc(a) for a in raw_arcs]

    def stitch_ring(arc_indices: list[int]) -> list[list[float]]:
        coords: list[list[float]] = []
        for idx in arc_indices:
            if idx < 0:
                pts = list(reversed(decoded_arcs[~idx]))
            else:
                pts = decoded_arcs[idx]
            if not pts:
                continue
            if coords:
                # Skip duplicate joining vertex
                if coords[-1] == pts[0]:
                    coords.extend(pts[1:])
                else:
                    coords.extend(pts)
            else:
                coords.extend(pts)
        # Drop consecutive duplicates caused by rounding
        dedup: list[list[float]] = []
        for pt in coords:
            if not dedup or dedup[-1] != pt:
                dedup.append(pt)
        if dedup and dedup[0] != dedup[-1]:
            dedup.append(dedup[0])
        return dedup

    def split_ring_at_antimeridian(ring: list[list[float]]) -> list[list[list[float]]]:
        """
        Split any polygon ring crossing the ±180° antimeridian into closed sub-rings
        where every consecutive vertex pair satisfies |Δlon| <= 180°.
        Handles:
          - General island/continent crossings (e.g. Russia Chukotka, Wrangel Island, Fiji)
          - Circumpolar wrap (e.g. Antarctica), closing cleanly along ±89.9° in 15° steps
        """
        if len(ring) < 4:
            return []

        jump_indices = [i for i in range(1, len(ring)) if abs(ring[i][0] - ring[i - 1][0]) > 180]
        if not jump_indices:
            return [ring]

        # Special case: circumpolar ring spanning the whole globe with a single ±180° closing wrap (Antarctica)
        if len(jump_indices) == 1 and (
            (ring[0][0] == -180.0 and ring[-2][0] == 180.0)
            or (ring[0][0] == 180.0 and ring[-2][0] == -180.0)
        ):
            open_pts = ring[:-1]
            avg_lat = sum(p[1] for p in open_pts) / len(open_pts)
            pole_lat = -89.9 if avg_lat < 0 else 89.9
            start_lon = open_pts[0][0]
            end_lon = open_pts[-1][0]
            step = -15.0 if end_lon > start_lon else 15.0
            edge: list[list[float]] = []
            cur = end_lon
            while (step < 0 and cur > start_lon) or (step > 0 and cur < start_lon):
                edge.append([round(cur, 2), pole_lat])
                cur += step
            edge.append([round(start_lon, 2), pole_lat])
            closed = open_pts + edge + [open_pts[0]]
            # Deduplicate consecutive identical points
            dedup: list[list[float]] = []
            for pt in closed:
                if not dedup or dedup[-1] != pt:
                    dedup.append(pt)
            return [dedup] if len(dedup) >= 4 else []

        # General crossing: break open ring into hemisphere-consistent chains at ±180°
        segments: list[tuple[str, list[list[float]]]] = []  # (hemi 'E'|'W', points)

        def hemi(lon: float) -> str:
            return "E" if lon >= 0 else "W"

        cur_pts: list[list[float]] = [ring[0]]
        cur_h = hemi(ring[0][0])

        for i in range(1, len(ring)):
            p1 = ring[i - 1]
            p2 = ring[i]
            lon1, lat1 = p1
            lon2, lat2 = p2
            dlon = lon2 - lon1
            if abs(dlon) > 180:
                if dlon < 0:
                    # Crossing eastward: +180 -> -180
                    lon2_u = lon2 + 360.0
                    denom = lon2_u - lon1
                    t = (180.0 - lon1) / denom if denom != 0 else 0.0
                    lat_c = round(lat1 + t * (lat2 - lat1), 2)
                    exit_pt = [180.0, lat_c]
                    entry_pt = [-180.0, lat_c]
                    next_h = "W"
                else:
                    # Crossing westward: -180 -> +180
                    lon2_u = lon2 - 360.0
                    denom = lon2_u - lon1
                    t = (-180.0 - lon1) / denom if denom != 0 else 0.0
                    lat_c = round(lat1 + t * (lat2 - lat1), 2)
                    exit_pt = [-180.0, lat_c]
                    entry_pt = [180.0, lat_c]
                    next_h = "E"

                if cur_pts[-1] != exit_pt:
                    cur_pts.append(exit_pt)
                segments.append((cur_h, cur_pts))
                cur_pts = [entry_pt]
                cur_h = next_h
                if entry_pt != p2:
                    cur_pts.append(p2)
            else:
                if cur_pts[-1] != p2:
                    cur_pts.append(p2)
        if cur_pts:
            segments.append((cur_h, cur_pts))

        # Merge wrap-around segments that share the same hemisphere (e.g. mainland Russia)
        if len(segments) >= 2 and segments[0][0] == segments[-1][0]:
            first_h, first_pts = segments[0]
            _, last_pts = segments[-1]
            # last_pts ends at ring[0] == first_pts[0]
            merged = last_pts + (first_pts[1:] if last_pts[-1] == first_pts[0] else first_pts)
            segments[0] = (first_h, merged)
            segments.pop()

        # Re-group by hemisphere and close each continuous piece cleanly along its ±180° edge
        result: list[list[list[float]]] = []
        for _, seg in segments:
            # Deduplicate consecutive points
            dedup: list[list[float]] = []
            for pt in seg:
                if not dedup or dedup[-1] != pt:
                    dedup.append(pt)
            if dedup and dedup[0] != dedup[-1]:
                dedup.append(dedup[0])
            if len(dedup) >= 4:
                result.append(dedup)
        return result

    def simplify_ring(ring: list[list[float]]) -> list[list[float]]:
        # Keep only valid rings with >= 4 vertices
        if len(ring) < 4:
            return []
        return ring

    def to_geojson_geom(geom: dict[str, Any]) -> dict[str, Any] | None:
        gtype = geom.get("type")
        if gtype == "Polygon":
            raw_rings = [r for r in (simplify_ring(stitch_ring(a)) for a in geom.get("arcs", [])) if r]
            if not raw_rings:
                return None
            # Split outer ring at antimeridian (verify holes never cross)
            for hr in raw_rings[1:]:
                if any(abs(hr[i][0] - hr[i - 1][0]) > 180 for i in range(1, len(hr))):
                    raise ValueError("Unexpected antimeridian crossing inside polygon hole ring")
            parts = split_ring_at_antimeridian(raw_rings[0])
            if not parts:
                return None
            if len(parts) == 1:
                return {"type": "Polygon", "coordinates": [parts[0]] + raw_rings[1:]}
            return {"type": "MultiPolygon", "coordinates": [[p] for p in parts]}
        if gtype == "MultiPolygon":
            polys = []
            for poly_arcs in geom.get("arcs", []):
                raw_rings = [r for r in (simplify_ring(stitch_ring(a)) for a in poly_arcs) if r]
                if not raw_rings:
                    continue
                for hr in raw_rings[1:]:
                    if any(abs(hr[i][0] - hr[i - 1][0]) > 180 for i in range(1, len(hr))):
                        raise ValueError("Unexpected antimeridian crossing inside multipolygon hole ring")
                parts = split_ring_at_antimeridian(raw_rings[0])
                if len(parts) == 1:
                    polys.append([parts[0]] + raw_rings[1:])
                else:
                    for p in parts:
                        polys.append([p])
            if not polys:
                return None
            return {"type": "MultiPolygon", "coordinates": polys}
        return None

    geometries = topo["objects"][obj_name]["geometries"]
    features: list[dict[str, Any]] = []
    for g in geometries:
        geom = to_geojson_geom(g)
        if not geom:
            continue
        props = g.get("properties") or {}
        name = str(props.get("name", "")).strip()
        fid = str(g.get("id", "")).strip()
        features.append({
            "type": "Feature",
            "properties": {"id": fid, "name": name},
            "geometry": geom,
        })

    return {"type": "FeatureCollection", "features": features}


def fetch_world_land(s: requests.Session) -> dict[str, Any]:
    last_err: Exception | None = None
    for url in (WORLD_ATLAS_COUNTRIES_URL, WORLD_ATLAS_FALLBACK_URL):
        try:
            r = s.get(url, timeout=30)
            r.raise_for_status()
            topo = r.json()
            return decode_topojson_to_geojson(topo, "countries")
        except Exception as exc:
            last_err = exc
            print(f"[warn] failed {url}: {exc}")
    raise RuntimeError(f"Unable to fetch world-atlas countries TopoJSON: {last_err}")


def fetch_bytes_with_resume(s: requests.Session, urls: list[str], label: str) -> bytes:
    """Download a file with per-URL retries and HTTP Range resume across mirrors."""
    last_err: Exception | None = None
    for url in urls:
        buf = bytearray()
        expected_total: int | None = None
        for attempt in range(1, 5):
            headers = {"Range": f"bytes={len(buf)}-"} if buf else {}
            try:
                with s.get(url, headers=headers, stream=True, timeout=(15, 45)) as r:
                    if r.status_code == 200 and buf:
                        buf.clear()
                    elif r.status_code not in (200, 206):
                        r.raise_for_status()
                    if expected_total is None:
                        cr = r.headers.get("Content-Range")
                        cl = r.headers.get("Content-Length")
                        if cr and "/" in cr and cr.split("/")[-1].isdigit():
                            expected_total = int(cr.split("/")[-1])
                        elif cl and cl.isdigit() and not buf:
                            expected_total = int(cl)
                    for chunk in r.iter_content(chunk_size=65536):
                        if chunk:
                            buf.extend(chunk)
                if expected_total is None or len(buf) >= expected_total:
                    print(f"[ok] fetched {label} ({len(buf):,} bytes) from {url}")
                    return bytes(buf)
                print(f"  [retry {attempt}] {label} partial {len(buf):,}/{expected_total:,} bytes")
            except Exception as exc:
                last_err = exc
                print(f"  [retry {attempt}] {label} via {url}: {type(exc).__name__}")
    raise RuntimeError(f"Failed to download {label}: {last_err}")


def fetch_country_info(s: requests.Session) -> dict[str, dict[str, str]]:
    text = fetch_bytes_with_resume(s, GEONAMES_COUNTRIES_URLS, "countryInfo.txt").decode("utf-8", errors="replace")
    countries: dict[str, dict[str, str]] = {}
    for line in text.splitlines():
        if not line or line.startswith("#"):
            continue
        parts = line.split("\t")
        if len(parts) < 9:
            continue
        code = parts[0].strip()
        name = parts[4].strip()
        continent = parts[8].strip()
        if code and name:
            countries[code] = {"name": name, "continent": continent}
    return countries


def fetch_admin1(s: requests.Session) -> dict[str, str]:
    text = fetch_bytes_with_resume(s, GEONAMES_ADMIN1_URLS, "admin1CodesASCII.txt").decode("utf-8", errors="replace")
    admin1: dict[str, str] = {}
    for line in text.splitlines():
        if not line or line.startswith("#"):
            continue
        parts = line.split("\t")
        if len(parts) < 2:
            continue
        key = parts[0].strip()  # e.g. US.CA
        # Use ASCII name for compact consistent display (fallback to UTF-8)
        name = (parts[2].strip() if len(parts) > 2 and parts[2].strip() else parts[1].strip())
        if key and name:
            admin1[key] = name
    return admin1


def fetch_cities15000(s: requests.Session) -> list[dict[str, Any]]:
    raw_zip = fetch_bytes_with_resume(s, GEONAMES_CITIES_URLS, "cities15000.zip")
    cities: list[dict[str, Any]] = []
    with zipfile.ZipFile(io.BytesIO(raw_zip)) as zf:
        with zf.open("cities15000.txt") as f:
            for raw_line in f:
                line = raw_line.decode("utf-8", errors="replace").rstrip("\n")
                if not line:
                    continue
                parts = line.split("\t")
                if len(parts) < 18:
                    continue
                tz = parts[17].strip()
                if not tz:
                    continue
                try:
                    lat = float(parts[4])
                    lon = float(parts[5])
                    pop = int(parts[14]) if parts[14] else 0
                except ValueError:
                    continue
                cc = parts[8].strip()
                if not cc:
                    continue
                name = parts[1].strip()
                asciiname = parts[2].strip() or name
                feature_code = parts[7].strip()
                admin1_code = parts[10].strip()
                cities.append({
                    "geonameid": int(parts[0]),
                    "name": name,
                    "asciiname": asciiname,
                    "lat": lat,
                    "lon": lon,
                    "feature_code": feature_code,
                    "countryCode": cc,
                    "admin1_code": admin1_code,
                    "population": pop,
                    "tz": tz,
                })
    print(f"Loaded {len(cities):,} raw rows from GeoNames cities15000.txt")
    return cities


def map_region(country_code: str, continent: str) -> str:
    if country_code in MIDDLE_EAST_CODES:
        return "Middle East"
    if country_code in NORTH_AMERICA_CODES:
        return "North America"
    if country_code in LATIN_AMERICA_EXTRA:
        return "Latin America"
    if continent == "EU":
        return "Europe"
    if continent == "AS":
        return "Asia-Pacific"
    if continent == "OC":
        return "Asia-Pacific"
    if continent == "SA":
        return "Latin America"
    if continent == "NA":
        return "Latin America"  # Central America & Caribbean
    if continent == "AF":
        return "Africa"
    return "Europe"


def clean_admin1(raw: str, city_name: str, cc: str) -> str:
    """Keep admin1 informative yet compact; drop redundant labels matching city name."""
    if not raw:
        return ""
    # For US/CA/AU, short 2-letter postal/state codes aren't in admin1_code for all, so strip boilerplate suffixes
    cleaned = raw.strip()
    for suffix in (
        " Oblast", " Governorate", " Province", " Prefecture", " Region", " District",
        " Department", " State", " Autonomous Region", " Municipality", " Voivodeship",
        " Territory", " Parish", " County", " Canton", " Division",
    ):
        if cleaned.endswith(suffix) and len(cleaned) > len(suffix) + 2:
            cleaned = cleaned[: -len(suffix)].strip()
    if cleaned.lower() == city_name.lower():
        return ""
    # Avoid long noisy admin1 labels like "Federally Administered Tribal Areas"
    if len(cleaned) > 22:
        cleaned = cleaned.split(",")[0].strip()
    if len(cleaned) > 22:
        return ""
    # For China/Japan/etc. where city==province name (e.g., Tokyo, Shanghai, Beijing), already skipped above
    return cleaned


def build_birthplaces(
    cities: list[dict[str, Any]],
    admin1_map: dict[str, str],
    countries: dict[str, dict[str, str]],
) -> list[list[Any]]:
    """
    Compact global birthplace search index:
      [name, admin1_or_empty, countryCode, lat, lon, tz]
    Prioritizes:
      - All capitals (PPLC) and top-level regional seats (PPLA) in small nations/territories
      - All cities with population >= 20,000 (keeps ~23,000-27,000 global towns; fits comfortably inside 1.2-2.5MB raw / <600KB gz)
      - Largest city for every country/territory present in cities15000 (guarantees 190+ countries/territories & islands)
    """
    # Track largest city per country so small island territories always remain searchable
    largest_by_country: dict[str, int] = {}
    for c in cities:
        cc = c["countryCode"]
        gid = c["geonameid"]
        if cc not in largest_by_country or c["population"] > largest_by_country[cc]:
            pass
    best_per_cc: dict[str, dict[str, Any]] = {}
    for c in cities:
        cc = c["countryCode"]
        prev = best_per_cc.get(cc)
        if prev is None or c["population"] > prev["population"]:
            best_per_cc[cc] = c
    must_keep_ids = {c["geonameid"] for c in best_per_cc.values()}
    for c in cities:
        if c["feature_code"] in ("PPLC", "PPLG"):
            must_keep_ids.add(c["geonameid"])

    def assemble(min_pop: int) -> list[list[Any]]:
        seen: set[tuple[str, str, str]] = set()
        rows: list[tuple[int, list[Any]]] = []
        # Sort by population desc so deduplication keeps largest metro/city
        for c in sorted(cities, key=lambda x: x["population"], reverse=True):
            gid = c["geonameid"]
            if c["population"] < min_pop and gid not in must_keep_ids:
                continue
            cc = c["countryCode"]
            if cc not in countries:
                continue
            # Use proper GeoNames name (clean UTF-8) for display
            name = c["name"]
            # GeoNames lists NYC as "New York City" — keep as clean "New York" if exact match?
            # Actually "New York City" is clear and unambiguous; keep authentic GeoNames label.
            admin_key = f"{cc}.{c['admin1_code']}"
            admin_raw = admin1_map.get(admin_key, "")
            # For US use crisp 2-letter state code directly from GeoNames admin1_code (huge byte saver & standard!)
            if cc == "US" and len(c["admin1_code"]) == 2 and c["admin1_code"].isalpha():
                admin1 = c["admin1_code"]
            else:
                admin1 = clean_admin1(admin_raw, name, cc)
            dedup_key = (c["asciiname"].lower(), admin1.lower(), cc)
            if dedup_key in seen:
                continue
            seen.add(dedup_key)
            lat = round(c["lat"], 3)
            lon = round(c["lon"], 3)
            rows.append((c["population"], [name, admin1, cc, lat, lon, c["tz"]]))
        rows.sort(key=lambda x: x[0], reverse=True)
        return [r[1] for r in rows]

    # Pick the richest threshold that stays within 1.2MB - 2.5MB raw and < 600KB gzipped
    chosen: list[list[Any]] = []
    for min_pop in (15000, 20000, 25000, 30000, 35000):
        candidate = assemble(min_pop)
        raw_bytes = json.dumps(candidate, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
        gz_bytes = gzip.compress(raw_bytes, compresslevel=9)
        print(
            f"  [birthplaces probe] min_pop>={min_pop}: {len(candidate):,} rows | "
            f"raw={len(raw_bytes)/1024/1024:.2f} MB | gz={len(gz_bytes)/1024:.1f} KB"
        )
        chosen = candidate
        if len(raw_bytes) <= 2_450_000 and len(gz_bytes) <= 580_000:
            break
    return chosen


def generate_tagline_and_highlights(
    city: dict[str, Any], country_name: str, region: str
) -> tuple[str, list[str]]:
    key = (city["countryCode"], city["asciiname"])
    if key in BESPOKE_CITY_COPY:
        return BESPOKE_CITY_COPY[key]

    # Deterministic variation keyed by geonameid so copy feels thoughtfully edited, not repetitive
    h = city["geonameid"]
    pop = city["population"]
    lat = abs(city["lat"])
    is_capital = city["feature_code"] == "PPLC"

    # Character descriptor
    if pop >= 3_000_000:
        scale_phrases = [
            f"Major {region} crossroads with dense transit, arts, and neighborhood contrast.",
            f"Expansive metropolitan center anchored by deep {country_name} history and commerce.",
            f"High-energy {country_name} hub uniting global exchange with distinct local quarters.",
        ]
    elif pop >= 800_000:
        scale_phrases = [
            f"Regional anchor in {country_name} balancing urban convenience with local character.",
            f"Established {country_name} city known for everyday livability and cultural depth.",
            f"Lively mid-to-large hub reflecting the architecture and tempo of {country_name}.",
        ]
    elif pop >= 200_000:
        scale_phrases = [
            f"Human-scaled {country_name} city offering strong local identity and calmer pacing.",
            f"Walkable regional center with authentic {country_name} heritage and steady rhythm.",
            f"Approachable city in {country_name} blending heritage streets with modern essentials.",
        ]
    else:
        scale_phrases = [
            f"Intimate {country_name} base prized for distinctive setting and unhurried days.",
            f"Compact destination offering direct contact with {country_name}'s coastal or highland rhythm.",
            f"Smaller {country_name} city with strong sense of place and restorative pace.",
        ]

    tagline = scale_phrases[h % len(scale_phrases)]

    # Grounded factual/geographic highlights
    highlights: list[str] = []
    if is_capital:
        highlights.append(f"National capital of {country_name}")
    elif pop >= 2_000_000:
        highlights.append("Major metropolitan transit hub")
    elif pop >= 500_000:
        highlights.append(f"Key regional center in {country_name}")
    else:
        highlights.append("Compact, human-scaled rhythm")

    if lat < 18:
        climate_pool = ["Warm tropical light year-round", "Bright equatorial seasons", "Vibrant outdoor street rhythm"]
    elif lat < 35:
        climate_pool = ["Mild winter sunlight", "Bright subtropical horizons", "Long warm-weather evenings"]
    elif lat < 50:
        climate_pool = ["Four distinct seasonal shifts", "Temperate cultural calendar", "Balanced daylight rhythms"]
    else:
        climate_pool = ["Crisp northern light contrasts", "Long bright summer evenings", "Cozy winter interior culture"]
    highlights.append(climate_pool[(h // 3) % len(climate_pool)])

    region_flavor: dict[str, list[str]] = {
        "Europe": ["Historic European street fabric", "Café & museum traditions", "Rail-connected regional access"],
        "Asia-Pacific": ["Rich regional culinary heritage", "Layered civic & market life", "Dynamic Asia-Pacific connectivity"],
        "North America": ["Distinct neighborhood communities", "Strong civic parks & trail access", "Connected continental travel"],
        "Latin America": ["Expressive plaza & café life", "Bold architectural color & craft", "Strong community hospitality"],
        "Middle East": ["Deep crossroads heritage", "Sunlit architectural geometry", "Intercontinental flight links"],
        "Africa": ["Vibrant contemporary energy", "Deep cultural & musical roots", "Warm hospitality traditions"],
    }
    pool = region_flavor.get(region, ["Distinctive local character"])
    highlights.append(pool[(h // 7) % len(pool)])

    return tagline, highlights


def build_relocation_cities(
    cities: list[dict[str, Any]],
    countries: dict[str, dict[str, str]],
) -> list[dict[str, Any]]:
    """Build exactly 500 curated cities balanced across 6 global regions."""
    # Index cities by (countryCode, normalized ascii name) choosing largest match
    by_key: dict[tuple[str, str], dict[str, Any]] = {}
    for c in sorted(cities, key=lambda x: x["population"], reverse=True):
        key = (c["countryCode"], c["asciiname"].lower())
        if key not in by_key:
            by_key[key] = c

    # Also build fallback name index for slight spelling differences
    selected_ids: set[int] = set()
    by_region: dict[str, list[dict[str, Any]]] = defaultdict(list)

    def add_city(c: dict[str, Any]) -> bool:
        gid = c["geonameid"]
        if gid in selected_ids:
            return False
        cc = c["countryCode"]
        cinfo = countries.get(cc)
        if not cinfo:
            return False
        region = map_region(cc, cinfo["continent"])
        if len(by_region[region]) >= REGION_QUOTAS[region]:
            return False
        # Skip Brooklyn duplicate inside New York City if NYC already chosen
        if cc == "US" and c["asciiname"] == "Brooklyn":
            return False
        selected_ids.add(gid)
        by_region[region].append(c)
        return True

    # 1. Add curated priority cities first
    for cc, name in CURATED_PRIORITY:
        match = by_key.get((cc, name.lower()))
        if not match:
            # Soft fallback: substring prefix inside same country
            candidates = [
                c for c in cities
                if c["countryCode"] == cc and (
                    c["name"].lower() == name.lower()
                    or c["asciiname"].lower().startswith(name.lower())
                )
            ]
            if candidates:
                match = max(candidates, key=lambda x: x["population"])
        if match:
            add_city(match)

    # 2. Ensure representation of capitals (PPLC) across countries in underfilled regions
    capitals = sorted(
        [c for c in cities if c["feature_code"] == "PPLC" and c["population"] >= 50_000],
        key=lambda x: x["population"],
        reverse=True,
    )
    for c in capitals:
        add_city(c)

    # 3. Fill remaining regional quotas with diverse major cities (limit per country so no single country dominates)
    per_country_cap: dict[str, int] = {
        "US": 58, "CA": 18, "CN": 28, "IN": 18, "JP": 15, "BR": 14, "MX": 16,
        "DE": 14, "FR": 13, "ES": 14, "IT": 13, "GB": 13, "AU": 12, "TR": 9,
        "ID": 9, "TH": 8, "VN": 7, "KR": 7, "ZA": 7, "MA": 7, "EG": 6, "NG": 5,
        "RU": 6, "UA": 4, "PK": 4, "BD": 2, "IR": 4, "SA": 5, "AE": 4,
    }
    country_counts: Counter[str] = Counter(
        c["countryCode"] for lst in by_region.values() for c in lst
    )
    for c in sorted(cities, key=lambda x: x["population"], reverse=True):
        if sum(len(v) for v in by_region.values()) >= sum(REGION_QUOTAS.values()):
            break
        cc = c["countryCode"]
        cap = per_country_cap.get(cc, 5)
        if country_counts[cc] >= cap:
            continue
        if c["population"] < 80_000:
            continue
        if add_city(c):
            country_counts[cc] += 1

    # 4. Final safety top-up ignoring per_country_cap if any region is still short
    if sum(len(v) for v in by_region.values()) < sum(REGION_QUOTAS.values()):
        for c in sorted(cities, key=lambda x: x["population"], reverse=True):
            if add_city(c):
                if sum(len(v) for v in by_region.values()) >= sum(REGION_QUOTAS.values()):
                    break

    # Serialize with clean unique IDs
    used_ids: set[str] = set()
    output: list[dict[str, Any]] = []
    all_selected = [c for lst in by_region.values() for c in lst]
    all_selected.sort(key=lambda x: x["population"], reverse=True)

    for c in all_selected:
        cc = c["countryCode"]
        country_name = countries[cc]["name"]
        region = map_region(cc, countries[cc]["continent"])
        # Clean display name for NYC
        display_name = "New York" if (cc == "US" and c["asciiname"] == "New York City") else c["name"]
        base_id = slugify(display_name)
        cid = base_id if base_id not in used_ids else f"{base_id}-{cc.lower()}"
        if cid in used_ids:
            cid = f"{base_id}-{c['geonameid']}"
        used_ids.add(cid)

        tagline, highlights = generate_tagline_and_highlights(c, country_name, region)
        output.append({
            "id": cid,
            "name": display_name,
            "country": country_name,
            "countryCode": cc,
            "region": region,
            "lat": round(c["lat"], 4),
            "lon": round(c["lon"], 4),
            "tz": c["tz"],
            "population": c["population"],
            "tagline": tagline,
            "highlights": highlights,
        })

    return output


def write_json(path: Path, data: Any) -> tuple[int, int]:
    path.parent.mkdir(parents=True, exist_ok=True)
    raw = json.dumps(data, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    path.write_bytes(raw)
    gz = gzip.compress(raw, compresslevel=9)
    return len(raw), len(gz)


def assert_no_antimeridian_jumps(geojson: dict[str, Any]) -> int:
    """Assert every polygon ring in a GeoJSON FeatureCollection satisfies |Δlon| <= 180°."""
    jumps = 0
    for f in geojson["features"]:
        name = f["properties"].get("name", "")
        g = f["geometry"]
        polys = [g["coordinates"]] if g["type"] == "Polygon" else g["coordinates"]
        for pi, poly in enumerate(polys):
            for ri, ring in enumerate(poly):
                for i in range(1, len(ring)):
                    dlon = abs(ring[i][0] - ring[i - 1][0])
                    if dlon > 180.0:
                        print(f"[ERROR] antimeridian jump in {name} poly={pi} ring={ri} i={i}: {ring[i-1]} -> {ring[i]} (Δlon={dlon:.2f})")
                        jumps += 1
    assert jumps == 0, f"Found {jumps} antimeridian polygon jumps!"
    return jumps


def main() -> None:
    import sys

    world_only = "--world-only" in sys.argv[1:]
    s = make_session()
    print("=== MapYourStars Geo Data Pipeline ===")

    # 1. World land GeoJSON (antimeridian-safe)
    world_land = fetch_world_land(s)
    assert_no_antimeridian_jumps(world_land)
    wl_raw, wl_gz = write_json(DATA_DIR / "worldLand.json", world_land)
    print(
        f"[ok] worldLand.json: {len(world_land['features'])} country features | 0 antimeridian jumps | "
        f"raw={wl_raw/1024:.1f} KB | gz={wl_gz/1024:.1f} KB"
    )

    if world_only:
        print("[ok] --world-only mode: birthplaces.json and relocationCities.json left untouched.")
        return

    # 2. GeoNames authoritative data
    countries = fetch_country_info(s)
    admin1 = fetch_admin1(s)
    cities = fetch_cities15000(s)
    print(f"[ok] GeoNames metadata: {len(countries)} countries, {len(admin1):,} admin1 codes")

    # 3. Birthplaces search index
    birthplaces = build_birthplaces(cities, admin1, countries)
    bp_raw, bp_gz = write_json(DATA_DIR / "birthplaces.json", birthplaces)
    bp_countries = {row[2] for row in birthplaces}
    print(
        f"[ok] birthplaces.json: {len(birthplaces):,} towns across {len(bp_countries)} countries/territories | "
        f"raw={bp_raw/1024/1024:.2f} MB | gz={bp_gz/1024:.1f} KB"
    )

    # 4. Curated 500 relocation cities
    relocation = build_relocation_cities(cities, countries)
    rc_raw, rc_gz = write_json(DATA_DIR / "relocationCities.json", relocation)
    rc_regions = Counter(c["region"] for c in relocation)
    rc_countries = {c["countryCode"] for c in relocation}
    print(
        f"[ok] relocationCities.json: {len(relocation)} cities across {len(rc_countries)} countries | "
        f"raw={rc_raw/1024:.1f} KB | gz={rc_gz/1024:.1f} KB"
    )
    print("     Regions:", dict(sorted(rc_regions.items())))

    # Quick sanity check for required benchmark cities
    bp_names = {r[0] for r in birthplaces}
    for must in ("New York City", "London", "Tokyo", "Shanghai", "Beijing", "Sydney", "Lisbon"):
        assert must in bp_names, f"Missing benchmark birthplace: {must}"
    rc_names = {c["name"] for c in relocation}
    for must in ("New York", "London", "Tokyo", "Shanghai", "Beijing", "Sydney", "Lisbon"):
        assert must in rc_names, f"Missing benchmark relocation city: {must}"

    print("[ok] Benchmark city verification passed!")


if __name__ == "__main__":
    main()
