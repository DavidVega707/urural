import json
from pathlib import Path

source = Path('guatemala-departamentos.geojson')
target = Path('guatemala-departamentos.js')
data = json.loads(source.read_text(encoding='utf-8'))

def distance_to_segment(point, start, end):
    x, y = point
    x1, y1 = start
    x2, y2 = end
    dx, dy = x2 - x1, y2 - y1
    if dx == 0 and dy == 0:
        return ((x - x1) ** 2 + (y - y1) ** 2) ** 0.5
    t = max(0, min(1, ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy)))
    px, py = x1 + t * dx, y1 + t * dy
    return ((x - px) ** 2 + (y - py) ** 2) ** 0.5

def simplify(points, tolerance=0.0025):
    if len(points) <= 3:
        return points
    max_distance = 0
    split = 0
    for index in range(1, len(points) - 1):
        distance = distance_to_segment(points[index], points[0], points[-1])
        if distance > max_distance:
            max_distance, split = distance, index
    if max_distance > tolerance:
        left = simplify(points[:split + 1], tolerance)
        right = simplify(points[split:], tolerance)
        return left[:-1] + right
    return [points[0], points[-1]]

features = []
for feature in data['features']:
    name = (feature.get('properties', {}).get('Depto') or '').strip()
    if not name or name.lower() == 'belice':
        continue
    geometry = feature.get('geometry') or {}
    rings = []
    for ring in geometry.get('coordinates', []):
        reduced = simplify(ring)
        if len(reduced) >= 3:
            rings.append(reduced)
    if rings:
        features.append({'type': 'Feature', 'properties': {'Depto': name}, 'geometry': {'type': 'Polygon', 'coordinates': rings}})

output = {'type': 'FeatureCollection', 'features': features}
target.write_text('window.GUATEMALA_DEPARTAMENTOS = ' + json.dumps(output, ensure_ascii=False, separators=(',', ':')) + ';\n', encoding='utf-8')
print(json.dumps({'features': len(features), 'bytes': target.stat().st_size}, ensure_ascii=False))
