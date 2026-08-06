import json
import re
from pathlib import Path
import openpyxl

source = Path(r'C:\Users\Urural\Downloads\BASE DE DATOS SEDES EDITABLE ultimo.xlsx')
target = Path('operational-data.js')
book = openpyxl.load_workbook(source, read_only=True, data_only=False)
sheet = book[' Sedes Activas']
active_ids = []
for row in sheet.iter_rows(min_row=2, values_only=True):
    value = str(row[0] or '').strip()
    if re.fullmatch(r'\d+(?:\.0)?', value):
        active_ids.append(int(float(value)))
payload = {'active_sede_ids': sorted(set(active_ids)), 'source': 'BASE DE DATOS SEDES EDITABLE ultimo.xlsx / Sedes Activas'}
target.write_text('window.OPERATIONAL_SEDE_STATUS = ' + json.dumps(payload, ensure_ascii=False, separators=(',', ':')) + ';\n', encoding='utf-8')
print(json.dumps({'active': len(payload['active_sede_ids']), 'file': str(target)}))
