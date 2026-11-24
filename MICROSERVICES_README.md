# 🍔 Vingo Food Delivery - Microservices Architecture

This project is organized into structured `backends/` and `frontends/` directories with full real-time WebSocket synchronization across all portals.

---

## 📁 Directory Structure

```
Food-Delivery/
├── backends/
│   ├── gateway/         # Port 8000 (Central Gateway & Socket.io Hub)
│   ├── customer/        # Port 8001 (Customer API Service)
│   ├── owner/           # Port 8002 (Restaurant Owner API Service)
│   ├── delivery/        # Port 8003 (Delivery Boy API Service)
│   └── admin/           # Port 8004 (Vingo Main Owner / Admin Service)
│
├── frontends/
│   ├── customer/        # Port 5173 (Customer Web App)
│   ├── owner/           # Port 5174 (Restaurant Owner Portal)
│   ├── delivery/        # Port 5175 (Delivery Partner App)
│   └── admin/           # Port 5176 (Vingo Main Owner Command Center)
│
├── shared/              # Shared models, database configuration, socket emitter
├── node_modules/        # Shared root dependencies
├── package.json         # Workspace orchestrator & start scripts
├── start-all.bat        # Double-click script to launch the full platform
├── start-all-backends.bat
└── start-all-frontends.bat
```

---

## 🌐 Port Matrix

### 🖥️ Frontends

| Role | Directory | Port | Target Backend |
| :--- | :--- | :--- | :--- |
| **🛍️ Customer** | `frontends/customer` | `http://localhost:5173` | `http://localhost:8001` |
| **🏪 Restaurant Owner** | `frontends/owner` | `http://localhost:5174` | `http://localhost:8002` |
| **🛵 Delivery Boy** | `frontends/delivery` | `http://localhost:5175` | `http://localhost:8003` |
| **👑 Vingo Main Owner (Admin)** | `frontends/admin` | `http://localhost:5176` | `http://localhost:8004` |

---

### ⚙️ Backend Microservices

| Service | Directory | Port | Key Features |
| :--- | :--- | :--- | :--- |
| **🚀 Central Gateway & Socket Hub** | `backends/gateway` | `8000` | Real-time Socket.IO server, WebSocket rooms, location broadcast, API reverse proxying |
| **🛍️ Customer Service** | `backends/customer` | `8001` | Auth, profile, address management, menu browsing, order placement, Razorpay payments |
| **🏪 Restaurant Owner Service** | `backends/owner` | `8002` | Shop management (outlets, open/close, rush mode), menu items CRUD, live KDS orders, shop earnings |
| **🛵 Delivery Partner Service** | `backends/delivery` | `8003` | Order assignments, accept orders, live GPS coordinates, delivery OTP verify, delivery earnings |
| **👑 Vingo Admin Service** | `backends/admin` | `8004` | Platform metrics & revenue overview, all shops, delivery boys, users, orders management, coupons |

---

## 🔄 Real-Time Socket.IO Synchronization

All frontends connect their WebSocket (`socket.io-client`) to the **Central Gateway (Port 8000)**.
Each backend microservice is equipped with an event relay (`shared/utils/socketEmitter.js`), so whenever a status or order changes:
1. Customer places order $\rightarrow$ Owner immediately receives `newOrder` notification with sound alert on Port 5174.
2. Owner clicks Accept / Preparing $\rightarrow$ Customer gets real-time status update on Port 5173.
3. Delivery boy receives `newAssignment` on Port 5175.
4. Delivery boy drives $\rightarrow$ Customer sees real-time bike movement on map (`delivery-boy-location`).
5. Delivery boy enters OTP $\rightarrow$ Customer order updates to Delivered.

---

## 🚀 How to Run

### Quick Launch (Double-Click Batch Scripts)
- **Run Everything**: Double-click [start-all.bat](file:///c:/Users/SUVOJIT%20MANNA/Desktop/MERN%20STACK/Food-Delivery/start-all.bat)
- **Run Backends Only**: Double-click [start-all-backends.bat](file:///c:/Users/SUVOJIT%20MANNA/Desktop/MERN%20STACK/Food-Delivery/start-all-backends.bat)
- **Run Frontends Only**: Double-click [start-all-frontends.bat](file:///c:/Users/SUVOJIT%20MANNA/Desktop/MERN%20STACK/Food-Delivery/start-all-frontends.bat)

### Terminal Commands (from workspace root)

```bash
# Start Backends
npm run start:gateway             # Port 8000
npm run start:backend:customer    # Port 8001
npm run start:backend:owner       # Port 8002
npm run start:backend:delivery    # Port 8003
npm run start:backend:admin       # Port 8004

# Start Frontends
npm run start:frontend:customer   # Port 5173
npm run start:frontend:owner      # Port 5174
npm run start:frontend:delivery   # Port 5175
npm run start:frontend:admin      # Port 5176
```
