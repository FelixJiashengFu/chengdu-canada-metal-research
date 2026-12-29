"""Reproduce the Dec 29 research snapshot. Standard library only. See README.md."""
from __future__ import annotations

import argparse
import csv
import hashlib
import io
import json
import re
from collections import Counter, defaultdict
from pathlib import Path
from zipfile import ZipFile

ROOT = Path(__file__).resolve().parent
STC = "https://www150.statcan.gc.ca/n1/"
FILES = {
    "inv": (STC + "tbl/csv/34100293-eng.zip",
            "c9f53967330f836a48aefbd37c665dce7cc421c5aac1160c58142ff99e279a2a"),
    "biz": (STC + "tbl/csv/33101174-eng.zip",
            "1243e3524c19ba37603a9c06933ceac61040f3734bef882f33736e386824ff59"),
}
for y, digest in enumerate([
    "512d82ed29ebc5fe0dfd0ed643a2366cb805e2dbd2cfd0035e7011ce55777bd1",
    "3f1dfb08f58cb20403bcfe9c876dfe60ca1a199741a8b5290d86ffd0ef36cbed",
    "b4e36e0cfd5e8a3927cf76a7a16fc820dd599320757f134891c7494990f6f777",
    "b1e0b69a8389d5bc8609d89215ae719de538aa6ce1051cb8c328f2903639cb64",
], 2023):
    FILES[f"trade-{y}"] = (STC + f"pub/71-607-x/2021004/zip/CIMT-CICM_Imp_{y}.zip", digest)

GEO = {"ON": "Ontario", "QC": "Quebec", "NS": "Nova Scotia", "NB": "New Brunswick",
       "NL": "Newfoundland and Labrador", "PE": "Prince Edward Island", "CA": "Canada"}
GEOS = {v:k for k,v in GEO.items()}
MONTHS = [f"{y}-{m:02}" for y in range(2023, 2027) for m in range(1, 13) if (y, m) <= (2026, 10)]
TYPES = {
    "nonres": ("非住宅合计", "Total non-residential"),
    "commercial": ("商业建筑", "Total commercial"),
    "industrial": ("工业建筑", "Total industrial"),
    "public": ("机构与政府建筑", "Total institutional and governmental"),
    "res": ("住宅合计", "Total residential"),
    "all": ("住宅及非住宅合计", "Total residential and non-residential"),
    "multi": ("多户住宅", "Multiple dwelling building total"),
    "office": ("办公楼", "Office buildings"),
    "warehouse": ("仓库", "Warehouses"),
    "plant": ("工厂", "Factories, plants"),
    "school": ("学校与教育设施", "Schools, education"),
    "health": ("医疗设施与医院", "Medical, hospital"),
}
NAICS = {
    "332321": "金属门窗制造", "238150": "玻璃及安装承包", "332329": "其他装饰与建筑金属制品制造",
    "238120": "钢结构与预制混凝土承包", "327215": "外购玻璃再加工", "331317": "铝压延、拉拔、挤压与合金加工",
    "332311": "预制金属建筑及部件制造", "332319": "其他板金与结构制品制造", "332619": "其他金属丝制品制造",
    "327214": "玻璃制造", "236220": "商业与机构建筑施工", "236210": "工业建筑及构筑物施工",
}
SIZE = ["Total, with employees", "1 to 4 employees", "5 to 9 employees", "10 to 19 employees",
        "20 to 49 employees", "50 to 99 employees", "100 to 199 employees", "200 to 499 employees", "500 plus employees"]
# Research labels, deliberately narrower than a customs classification service.
HS = {
    "761010": ("铝制门窗、框架及门槛", "Aluminium doors, windows, frames & thresholds"),
    "761090": ("其他铝结构及部件", "Other aluminium structures & parts"),
    "760421": ("铝合金空心型材", "Hollow aluminium alloy profiles"),
    "760429": ("其他铝合金棒、杆及型材", "Other aluminium alloy bars, rods & profiles"),
    "760612": ("矩形铝合金板片带，厚度超过 0.2 mm", "Rectangular aluminium alloy sheet, plate & strip over 0.2 mm"),
    "700719": ("其他钢化安全玻璃", "Other tempered safety glass"),
    "700729": ("其他夹层安全玻璃", "Other laminated safety glass"),
    "700800": ("多层中空玻璃单元", "Insulating glass units"),
    "730661": ("焊接方形或矩形钢铁管及空心型材", "Welded square or rectangular iron or steel hollow sections"),
    "730890": ("其他钢铁结构及部件", "Other iron or steel structures & parts"),
    "830241": ("建筑用贱金属配件", "Base metal fittings for buildings"),
    "830260": ("贱金属自动闭门器", "Base metal automatic door closers"),
    "731420": ("特定规格焊接钢铁丝网栅", "Heavy welded iron or steel mesh"),
    "731431": ("镀锌焊接钢铁丝网栅", "Zinc-coated welded iron or steel mesh"),
    "731439": ("其他焊接钢铁丝网栅", "Other welded iron or steel mesh"),
    "731441": ("其他镀锌钢铁丝网栅", "Other zinc-coated iron or steel mesh"),
    "731442": ("塑料涂覆钢铁丝网栅", "Plastic-coated iron or steel mesh"),
    "731449": ("其他钢铁丝网栅", "Other iron or steel mesh"),
}


def write(path, header, rows):
    with path.open("x", encoding="utf-8-sig", newline="") as handle:
        writer = csv.writer(handle, lineterminator="\n")
        writer.writerow(header)
        writer.writerows(rows)


def records(z, name):
    with z.open(name) as source:
        yield from csv.DictReader(io.TextIOWrapper(source, encoding="utf-8-sig", newline=""))


def number(row, uom):
    assert (row["SCALAR_FACTOR"], row["UOM"]) == ("units", uom)
    assert row["STATUS"] in ("", "r", "p") and not row["TERMINATED"], row
    assert row["VALUE"].isdigit(), row
    return int(row["VALUE"])


def investment(z, target):
    types = {en:key for key, (_, en) in TYPES.items()}
    keys = {"Unadjusted - current":"nominal", "Unadjusted - constant":"real"}
    values = {}
    vectors = {}
    for row in records(z, "34100293.csv"):
        date, area = row["REF_DATE"], row["GEO"]
        if area not in GEOS or date < MONTHS[0] or row["Type of work"] != "Types of work, total":
            continue
        cat, mode = row["Type of structure"], row["Investment Value"]
        if cat not in types or mode not in keys:
            continue
        key = (GEOS[area], types[cat], keys[mode])
        assert date in MONTHS and (*key, date) not in values
        assert vectors.setdefault(key, row["VECTOR"]) == row["VECTOR"]
        values[(*key, date)] = number(row, "Dollars")
    assert len(values) == len(MONTHS)*len(GEO)*len(types)*2
    write(target/"investment.csv", ["province","structure","basis","vector",*MONTHS],
          ((*k, vectors[k], *(values[(*k, m)] for m in MONTHS)) for k in sorted(vectors)))
    return len(values)


def business(z, target):
    values = {}
    names = {}
    for row in records(z, "33101174.csv"):
        entity = row["North American Industry Classification System (NAICS)"]
        code = entity.rsplit("[",1)[1].rstrip("]")
        if row["GEO"] not in GEOS or code not in NAICS:
            continue
        assert row["REF_DATE"] == "2026-01"  # period 1 in the June 2026 edition
        k = GEOS[row["GEO"]], code, SIZE.index(row["Employment size"])
        assert k not in values
        values[k] = number(row, "Number"), row["VECTOR"]
        name = entity.split(" [")[0]
        assert names.setdefault(code, name) == name
    assert len(values) == 463 and set(names) == set(NAICS)
    for p in GEO:
        for code in NAICS:
            # StatCan omits empty cells. Keep absent bands blank for display.
            bands = [values[p, code, k][0] for k in range(1,9) if (p, code, k) in values]
            assert (sum(bands) if bands else None) == values.get((p,code,0), (None,))[0]
    write(target/"locations.csv", ["province","NAICS","size_index","locations","vector"],
          ((*k,*values[k]) for k in sorted(values)))
    return {k:[v,names[k]] for k,v in NAICS.items()}, len(values)


def customs(z, yr, depth=6):
    # HS6 already aggregates HS10. Never add both files together. State rows are disjoint.
    [file] = [n for n in z.namelist() if n.endswith(".csv") and ("ODPFN015" if depth==6 else "ODPFN014") in n]
    values = Counter()
    date_set = set()
    with z.open(file) as raw:
        assert raw.readline().split(b",")[1] == f"HS{depth}".encode()
        codes = {k.encode() for k in HS}
        for line in raw:
            if line[10:16] not in codes:
                continue
            ym, item, origin, province, _, value, *_ = line.decode("utf8").replace('"','').split(",")
            assert ym.startswith(yr) and len(item) == depth and len(origin) == 2
            date = ym[:4] + "-" + ym[4:]
            date_set.add(date)
            for area in ("CA", province) if province in GEO and province!="CA" else ("CA",):
                key = area, item[:6], date
                values[(*key, "world")] += int(value)
                if origin == "CN":
                    values[(*key, "CN")] += int(value)
    assert sorted(date_set) == [m for m in MONTHS if m[:4]==yr], sorted(date_set)
    return values


def trade(archives, target, verify):
    data = {}
    for name, path in archives.items():
        if not name.startswith("trade-"):
            continue
        with ZipFile(path) as z:
            yr = name[-4:]
            summary = customs(z, yr)
            if verify:
                detail = customs(z, yr, 10)
                diff = [key for key in summary.keys()|detail.keys() if summary[key] != detail[key]]
                if diff:
                    raise ValueError(f"HS10 mismatch: {len(diff)}, {diff[:5]}")
                print(f"{yr}: HS6 and independent HS10 totals agree")
            data.update(summary)
    # Blank distinguishes absent combinations in a sparse file from reported zero values.
    write(target/"imports.csv", ["province","HS6","origin",*MONTHS],
          ((p,k,o,*(data.get((p,k,m,o)) for m in MONTHS)) for p in GEO for k in HS for o in ("world","CN")))
    return len(data)


def prepare(folder, target, verify):
    archives = {}
    for name, (url, expected) in FILES.items():
        file = folder/(name+".zip")
        actual = hashlib.sha256(file.read_bytes()).hexdigest()
        if actual != expected:
            raise ValueError(f"{url} differs from the Dec 29 vintage. Review revisions before creating a new edition. {actual}")
        archives[name] = file
    target.mkdir(parents=True, exist_ok=True)
    if any(target.iterdir()):
        raise FileExistsError("Choose an empty output directory")
    with ZipFile(archives["biz"]) as z:
        industries, locations = business(z, target)
    with ZipFile(archives["inv"]) as z:
        n = investment(z, target)
    count = trade(archives, target, verify)
    info = dict(asOf="2026-12-29", months=MONTHS, geographies=GEO, structures=TYPES, industries=industries,
                employeeBands=SIZE, products=HS, inventory=dict(investment=n, imports=count, locations=locations),
                inputs={k:dict(url=u, sha256=h) for k,(u,h) in FILES.items()})
    (target/"sources.json").write_text(json.dumps(info, indent=2, ensure_ascii=False)+"\n", encoding="utf8", newline="\n")
    print("Wrote", target, info["inventory"])


if __name__ == "__main__":
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("archives", type=Path, help="Directory containing inv.zip, biz.zip, trade-2023.zip … trade-2026.zip")
    p.add_argument("out", type=Path, help="New or empty directory")
    p.add_argument("--check-hs10", action="store_true", help="Cross-check every cell with separately aggregated ten-digit rows.")
    args = p.parse_args()
    prepare(args.archives, args.out, args.check_hs10)
