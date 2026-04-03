# Smart Tracker: Application Walkthrough

## 🔐 Authentication
The app uses **Supabase Auth**. Sign in with your registered email and password.
To view "Activity Logs", a secondary **Manager Password** is required (default is 'admin123' if set via SQL).

## 📊 Dashboard
Your high-level overview. Tracks:
- Total Stock Value
- Items Out of Stock
- Low Stock Alerts

## 📦 Inventory Management
- **List View**: All items with their status, quantity, and threshold.
- **Search**: Fast filtering by name or SKU.
- **Adding Items**: Click "Add New Item" to register new stock.

## 🔄 Stock Updates
- Click the **Stock** button on any item.
- Select **Sale**, **Purchase**, or **Adjustment**.
- Enter quantity and price.
- Changes are tracked in real-time.

## 📜 Activity Reports
- Secure, date-based archives.
- View every warehouse movement with timing and financial impact.

## ⚙️ Technical Stack
- React + Vite + TypeScript
- TailwindCSS
- Supabase (Auth + Postgres)
- Zustand (State Management)
