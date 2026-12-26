// Mock tool server so the example runs end to end with no real system.
// Replace these endpoints with your own API in tools.config.json.
import Fastify from 'fastify';

const app = Fastify({ logger: true });

app.get('/tools/agenda', async () => ({
  date: new Date().toISOString().slice(0, 10),
  events: [
    { time: '09:00', title: 'Daily standup' },
    { time: '14:00', title: 'Client call' },
  ],
}));

app.get('/tools/orders', async () => ({
  orders: [
    { id: 'ord_1', status: 'paid', total: 149.9 },
    { id: 'ord_2', status: 'pending', total: 89.9 },
  ],
}));

await app.listen({ host: '0.0.0.0', port: 4000 });
