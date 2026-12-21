const BASE_URL = '/api/v1';

async function request(path, options = {}) {
  const res = await fetch(`${BASE_URL}${path}`, {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data;
}

export const agrovaultApi = {
  getHealth: () => request('/health'),
  getRooms: () => request('/rooms'),
  getBatches: () => request('/batches'),
  getFarmers: () => request('/farmers'),
  getBuyers: () => request('/buyers'),
  getOrders: () => request('/orders'),
  getAnalytics: () => request('/analytics'),
  getAiRisk: () => request('/ai-risk'),
  triggerOverheat: (roomId) => request(`/rooms/${roomId}/overheat`, { method: 'POST' }),
  coolRoom: (roomId) => request(`/rooms/${roomId}/cool`, { method: 'POST' }),
  placeOrder: (payload) =>
    request('/orders', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  getOrderQuote: (payload) =>
    request('/orders/quote', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  addBatch: (payload) =>
    request('/batches', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  resetDemo: () => request('/demo/reset', { method: 'POST' }),
};
