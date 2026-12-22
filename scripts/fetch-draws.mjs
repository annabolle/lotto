// Holt die letzten 10 Samstagsziehungen (LOTTO 6aus49) von lotto.de
// und schreibt sie nach data/draws.json. Ohne Abhängigkeiten, Node 18+.
import { writeFile, mkdir } from 'node:fs/promises';

const API = 'https://www.lotto.de/api/stats/entities.lotto';
const COUNT = 10;

async function get(path) {
  const res = await fetch(`${API}/${path}`, { headers: { 'User-Agent': 'Mozilla/5.0 (lotto-app)' } });
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
  return res.json();
}

// Ziehungstage eines Jahres (neueste zuerst). lotto.de erwartet einen Zeitstempel in ms.
async function drawDays(endTs) {
  const data = await get(`history/${endTs}`);
  return (data.days || []).map((d) => d.date);
}

const isSaturday = (iso) => new Date(`${iso}T12:00:00Z`).getUTCDay() === 6;

let saturdays = (await drawDays(Date.now())).filter(isSaturday);
if (saturdays.length < COUNT) {
  const endOfLastYear = Date.UTC(new Date().getUTCFullYear(), 0, 1) - 1;
  saturdays = saturdays.concat((await drawDays(endOfLastYear)).filter(isSaturday));
}
saturdays = saturdays.slice(0, COUNT);
if (saturdays.length === 0) throw new Error('Keine Samstagsziehungen gefunden');

const draws = [];
for (const iso of saturdays) {
  const [y, m, d] = iso.split('-').map(Number);
  const list = await get(`draws/${Date.UTC(y, m - 1, d, 11)}`); // Mittag: sicher innerhalb des Tages
  const entry = (Array.isArray(list) ? list : [list]).find((x) => x?.gameType?.name?.includes('Samstag'));
  if (!entry || !entry.drawNumbersCollection?.length) {
    console.warn(`Noch keine Zahlen für ${iso}, übersprungen`);
    continue;
  }
  const numbers = [...entry.drawNumbersCollection].sort((a, b) => a.index - b.index).map((x) => x.drawNumber);
  if (numbers.length !== 6 || numbers.some((n) => n < 1 || n > 49)) throw new Error(`Unplausible Zahlen für ${iso}`);
  draws.push({ date: iso, numbers, superNumber: entry.superNumber });
}

await mkdir('data', { recursive: true });
await writeFile('data/draws.json', JSON.stringify({ updated: new Date().toISOString(), draws }, null, 2) + '\n');
console.log(draws.map((d) => `${d.date}: ${d.numbers.join(' ')} | SZ ${d.superNumber}`).join('\n'));
