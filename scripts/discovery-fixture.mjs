import http from 'node:http';
const studios = [
  { id: 'mirror', name: 'Fixture Mirror Studio', location: 'Indiranagar', type: ['Dance'], price: '₹1,200/hr', amenities: ['Mirrors'] },
  { id: 'plain', name: 'Fixture Plain Studio', location: 'Indiranagar', type: ['Dance'], price: '1000', amenities: [] },
  { id: 'expensive', name: 'Fixture Premium Studio', location: 'Indiranagar', type: ['Dance'], price: '2500', amenities: ['Mirrors'] },
];
http.createServer((req, res) => {
  const url = new URL(req.url, 'http://127.0.0.1:4410');
  res.setHeader('Content-Type', 'application/json');
  if (req.method !== 'GET') { res.writeHead(405); return res.end('{}'); }
  if (url.searchParams.get('location') === 'Offline') { res.writeHead(503); return res.end('{}'); }
  if (url.pathname.endsWith('/availability')) {
    const date = url.searchParams.get('date');
    return res.end(JSON.stringify({ date, operationalHours: { open: '16:00', close: '21:00' }, busy: [{ start: `${date}T17:00:00+05:30`, end: `${date}T18:00:00+05:30`, kind: 'booking' }] }));
  }
  res.end(JSON.stringify({ data: studios, total: studios.length, page: 1, limit: 100 }));
}).listen(4410, '127.0.0.1');
