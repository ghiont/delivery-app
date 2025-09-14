# Delivery Backend (Demo)
## Quick start
```bash
cd apps/backend
npm install
npm start
```
The server listens on port 4000 by default.
Endpoints:
- POST /api/orders { pickup, dropoff, price, customerName }
- GET /api/courier/jobs
- POST /api/orders/:id/accept { courierId }
- POST /api/orders/:id/status { status }
- POST /api/courier/:id/location { lat, lng, timestamp }
WebSocket events: connect, new_order, order_update, courier_location, assignment
