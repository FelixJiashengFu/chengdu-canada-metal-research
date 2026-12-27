"""Read the official Q1, Q2 English workbooks supplied as command-line paths.
Example: python recount_lmia.py tfwp_2026q1_pos_en.xlsx tfwp_2026q2_pos_en.xlsx
Uses no network and writes no files. No personal or employer information is printed.
"""
import sys, csv, zipfile
from pathlib import Path
from collections import defaultdict
from xml.etree import ElementTree as ET

NS='{http://schemas.openxmlformats.org/spreadsheetml/2006/main}'
counts=defaultdict(lambda:[0,0])
def col_value(cell,strings):
    if cell.get("t")=="inlineStr":
        return ''.join(cell.itertext()).strip()
    text=cell.findtext(NS+'v','')
    return (strings[int(text)] if cell.get("t")=="s" else text).strip()

if len(sys.argv)!=3:
    raise SystemExit(__doc__)
for quarter,filename in zip(('2026Q1','2026Q2'),sys.argv[1:]):
    with zipfile.ZipFile(filename) as z:
        strings=[]
        if 'xl/sharedStrings.xml' in z.namelist():
            strings=[''.join(t.itertext()) for t in ET.fromstring(z.read('xl/sharedStrings.xml')).findall(NS+'si')]
        sheet=ET.fromstring(z.read('xl/worksheets/sheet1.xml'))
        rows=sheet.find(NS+'sheetData').findall(NS+'row')
        headings={cell.get("r")[0]:col_value(cell,strings) for cell in rows[1].findall(NS+'c')}
        assert headings['E']=='Occupation' and headings['G']=='Approved LMIAs' and headings['H']=='Approved Positions'
        for row in rows[2:]:
            data={cell.get("r")[0]:col_value(cell,strings) for cell in row.findall(NS+'c')}
            if not data.get('E','').startswith('72106-'): continue
            index=(quarter,data['A'],data['B'])
            counts[index][0]+=int(data['G'])
            counts[index][1]+=int(data['H'])
with (Path(__file__).resolve().parents[1]/'data'/'lmia-72106.csv').open(encoding='utf-8-sig',newline='') as f:
    expected={tuple(r[:3]):list(map(int,r[3:])) for r in list(csv.reader(f))[1:]}
for index in sorted(counts):
    print(*index,*counts[index],sep=' | ')
if counts!=expected:raise SystemExit('Differences from the published snapshot. Check quarters and any data revisions.')
print('All grouped counts match the report.')
