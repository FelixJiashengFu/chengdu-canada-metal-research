"""Compile two separate datasets: StatCan series and anonymous product counts."""
import csv
from collections import Counter
import json
from pathlib import Path

SITE = Path(__file__).resolve().parents[1]
DATA = SITE.parent / "research/eastern-markets-20261229/data"
ASSETS = SITE / "markets"
PROVINCES = ("ON", "QC", "NS", "NB", "NL", "PE")
AREAS = (*PROVINCES, "CA")


LINKS = {
    "investment":"https://open.canada.ca/data/en/dataset/80017dc7-5c64-4b9a-9d33-7cb1e8c67637",
    "business":"https://open.canada.ca/data/en/dataset/1ba3740f-030f-4a77-8963-38a94944d6a7",
    "trade":"https://open.canada.ca/data/dataset/2909a648-5753-4924-878a-b069392d9cde",
    "definition":"https://www150.statcan.gc.ca/n1/pub/71-607-x/2021004/concepts-eng.htm",
    "release":"https://www150.statcan.gc.ca/n1/daily-quotidien/261218/dq261218b-eng.htm",
    "licence":"https://www.statcan.gc.ca/en/terms-conditions/open-licence",
    "UWM":"https://www.cbsa-asfc.gc.ca/sima-lmsi/mif-mev/uwm-eng.html",
    "AE":"https://www.cbsa-asfc.gc.ca/sima-lmsi/mif-mev/ae-eng.html",
    "SIMA":"https://www.cbsa-asfc.gc.ca/sima-lmsi/mif-mev/",
    "scope":"https://www.cbsa-asfc.gc.ca/sima-lmsi/asr-ddp-eng.html",
    "finance":"https://www.canada.ca/en/department-finance/programs/international-trade-finance-policy/canadas-tariff-responses/canadas-tariffs-steel-aluminum.html",
}


def rows(name):
    with (DATA/name).open(encoding="utf-8-sig", newline="") as f:
        yield from csv.DictReader(f)


def series(filename, key, variants, keys, months):
    values = {}
    for row in rows(filename):
        p, k = row["province"], row[key]
        name = k+"-"+row[variants[0]]
        if p not in AREAS or k not in keys or row[variants[0]] not in variants[1]:
            raise ValueError((filename, p, name))
        if p in values.setdefault(name, {}) or list(row)[-len(months):] != months:
            raise ValueError("Duplicate or misaligned StatCan series")
        values[name][p] = [int(row[m]) if row[m] else None for m in months]
    if len(values) != len(variants[1])*len(keys) or any(set(v)!=set(AREAS) for v in values.values()):
        raise ValueError("Missing province or series")
    return values


def official_data():
    info = json.loads((DATA/"sources.json").read_text(encoding="utf-8"))
    months = info["months"]
    if months != [f"{year}-{month:02}" for year in range(2023, 2027)
                  for month in range(1, 13) if (year, month) <= (2026, 10)]:
        raise ValueError("Review comparison windows for the new reference period")
    invest = series("investment.csv", "structure", ("basis", ("nominal", "real")), info["structures"], months)
    trade = series("imports.csv", "HS6", ("origin", ("world", "CN")), info["products"], months)
    locations = {code:{p:[None]*9 for p in AREAS} for code in info["industries"]}
    for row in rows("locations.csv"):
        cells = locations[row["NAICS"]][row["province"]]
        i = int(row["size_index"])
        if not 0 <= i <= 8 or cells[i] is not None:
            raise ValueError("Invalid employment band")
        cells[i] = int(row["locations"])
    for table in locations.values():
        for cells in table.values():
            if sum(v or 0 for v in cells[1:]) != (cells[0] or 0):
                raise ValueError("Business count totals do not reconcile")
    for code in info["products"]:
        for p in AREAS:
            for cn, world in zip(trade[code+"-CN"][p], trade[code+"-world"][p]):
                if (cn or 0) > (world or 0):
                    raise ValueError("Country exceeds all origins")
    for key, data in [("investment", invest), ("imports", trade), ("locations", locations)]:
        n = sum(v is not None for t in data.values() for series_ in t.values() for v in series_)
        if n != info["inventory"][key]:
            raise ValueError("Unexpected observation count in "+key)
    return {k:info[k] for k in ("asOf","months","structures","products","industries")} | {
        "provinces": PROVINCES, "invest": invest, "trade": trade, "locations": locations}


def coverage(survey):
    """Count profiles with identical evidence patterns, never join to official data.

    A bit is set for each product with evidence at the given threshold. All IDs,
    registration information, names, cities, URLs and notes stay in the reader.
    """
    tags = list(survey["tags"])
    if tags != ["CW", *[f"M{i}" for i in range(1,8)], "W", "T"]:
        raise ValueError("Update the product dictionary")
    counts = Counter()
    for r in survey["rows"]:
        if r["p"] not in PROVINCES or r["sector"] not in ("G","P","W","T"):
            raise ValueError("Invalid survey category")
        def mask(level):
            return sum(1<<i for i,key in enumerate(tags) if r["matrix"][key] >= level)
        counts[(r["p"], r["sector"], mask(2), mask(1))] += 1
    return dict(tags=tags, buckets=[[*key,n] for key,n in sorted(counts.items())])


def market_sections(data):
    market = official_data()
    market["match"] = coverage(data)
    def read(name):
        return (SITE/"sections"/name).read_text(encoding="utf-8")
    refs=json.dumps({k:LINKS[k] for k in ('AE','UWM','finance','scope','SIMA')},separators=(',',':'))
    return dict(MARKET=read("market.html")+'\n<script type="application/json" id="official-links">'+refs+'</script>', MATCH=read("match.html"),
                MARKET_DATA=json.dumps(market, ensure_ascii=False, separators=(",", ":")).replace("<",r"\u003c"))


def assets(ext, public=False):
    names = (["kit", "series", "plot", "scope", "market", "pack", "match"] + (["finder"] if public else [])
             if ext=="js" else ["cover", "market", "match"])
    return "\n" + "\n".join((ASSETS/(name+"."+ext)).read_text(encoding="utf-8") for name in names)
