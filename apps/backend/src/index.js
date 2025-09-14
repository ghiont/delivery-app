const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const cors = require('cors');
const bodyParser = require('body-parser');
const { v4: uuidv4 } = require('uuid');

const app = express();
app.use(cors());
app.use(bodyParser.json());

const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: '*' }
});

// Simple in-memory stores (for demo):
const orders = {}; // id -> order
const couriers = {}; // courierId -> {id, socketId, online}

// Utility: broadcast available orders to connected couriers
function broadcastNewOrder(order) {
  io.emit('new_order', order); // in real app, we'd target nearby couriers
}

// Routes
app.post('/api/orders', (req, res) => {
  const { pickup, dropoff, price, customerName } = req.body;
  const id = uuidv4();
  const order = {
    id, pickup, dropoff, price: price || 0, customerName: customerName || 'Customer',
    status: 'pending', createdAt: new Date().toISOString(), courierId: null
  };
  orders[id] = order;
  // broadcast to couriers
  broadcastNewOrder(order);
  res.status(201).json(order);
});

app.get('/api/orders/:id', (req, res) => {
  const id = req.params.id;
  if (!orders[id]) return res.status(404).json({error:'not found'});
  res.json(orders[id]);
});

// Courier: list available jobs (pending)
app.get('/api/courier/jobs', (req, res) => {
  const pending = Object.values(orders).filter(o => o.status === 'pending');
  res.json(pending);
});

// Courier registers (simple) to receive socket id mapping
app.post('/api/courier/register', (req, res) => {
  const { courierId, socketId } = req.body;
  couriers[courierId] = { id: courierId, socketId, online: true };
  res.json({ ok:true });
});

// Courier accepts a job
app.post('/api/orders/:id/accept', (req, res) => {
  const id = req.params.id;
  const { courierId } = req.body;
  const order = orders[id];
  if (!order) return res.status(404).json({ error: 'order not found' });
  if (order.status !== 'pending') return res.status(400).json({ error: 'order not available' });
  order.status = 'assigned';
  order.courierId = courierId;
  order.assignedAt = new Date().toISOString();
  orders[id] = order;
  // notify customer & courier via socket
  io.emit('order_update', order);
  // send assignment event to specific courier socket if known
  const c = couriers[courierId];
  if (c && c.socketId) {
    io.to(c.socketId).emit('assignment', order);
  }
  res.json(order);
});

// Update status (picked_up, delivered)
app.post('/api/orders/:id/status', (req, res) => {
  const id = req.params.id;
  const { status } = req.body;
  const order = orders[id];
  if (!order) return res.status(404).json({ error: 'order not found' });
  order.status = status;
  order.updatedAt = new Date().toISOString();
  orders[id] = order;
  io.emit('order_update', order);
  res.json(order);
});

// Courier location updates (sent from client via socket or REST)
app.post('/api/courier/:id/location', (req, res) => {
  const id = req.params.id;
  const { lat, lng, timestamp } = req.body;
  const payload = { courierId:id, lat, lng, timestamp };
  // broadcast location -- in production we would emit to order room only
  io.emit('courier_location', payload);
  res.json({ ok:true });
});

// Socket connections
io.on('connection', (socket) => {
  console.log('socket connected', socket.id);
  // optional auth in handshake
  socket.on('register_courier', ({ courierId }) => {
    couriers[courierId] = { id: courierId, socketId: socket.id, online: true };
    console.log('courier registered', courierId);
  });

  socket.on('join_order', (orderId) => {
    socket.join(orderId);
    console.log('socket joined order', orderId);
  });

  socket.on('courier_accept', ({ orderId, courierId }) => {
    const order = orders[orderId];
    if (!order) return socket.emit('error', 'order not found');
    if (order.status !== 'pending') return socket.emit('error', 'order not available');
    order.status = 'assigned';
    order.courierId = courierId;
    orders[orderId] = order;
    io.to(orderId).emit('order_update', order);
    io.emit('order_update', order);
  });

  socket.on('location_update', ({ courierId, lat, lng, timestamp, orderId }) => {
    const payload = { courierId, lat, lng, timestamp, orderId };
    // Emit to order room and broadcast for demo
    if (orderId) io.to(orderId).emit('courier_location', payload);
    io.emit('courier_location', payload);
  });

  socket.on('status_update', ({ orderId, status }) => {
    const order = orders[orderId];
    if (!order) return;
    order.status = status;
    order.updatedAt = new Date().toISOString();
    orders[orderId] = order;
    io.emit('order_update', order);
  });

  socket.on('disconnect', () => {
    // mark courier offline if matched
    Object.values(couriers).forEach(c => { if (c.socketId === socket.id) c.online = false; });
    console.log('socket disconnected', socket.id);
  });
});

const PORT = process.env.PORT || 4000;
server.listen(PORT, () => console.log('Server listening on', PORT));
