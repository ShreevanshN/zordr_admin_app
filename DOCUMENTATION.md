# Zordr Partner App Documentation

> **Restaurant Partner Portal** - Comprehensive outlet management system for food vendors

---

## 📋 Overview

The Zordr Partner App is a web-based portal built with **React + TypeScript + Vite** that empowers restaurant partners to manage their outlet operations within the Zordr ecosystem. Partners can handle orders, manage menus, view analytics, and control their team—all from a single, intuitive dashboard.

---

## 🏗️ Architecture

### Tech Stack
- **Framework**: React 18 with TypeScript
- **Build Tool**: Vite
- **Routing**: React Router v6
- **State Management**: React Query + Context API
- **UI Components**: Shadcn UI (Radix UI + Tailwind CSS)
- **Notifications**: Sonner (toast notifications)
- **API Communication**: Custom `apiFetch` utility with axios

### Application Structure

```
src/
├── pages/           # Main route components
│   ├── Index.tsx    # Landing page
│   ├── Login.tsx    # Partner authentication
│   ├── Dashboard.tsx # Main dashboard hub
│   └── NotFound.tsx # 404 page
├── components/      # Reusable UI components
│   ├── dashboard/   # Dashboard-specific tabs
│   └── ui/          # Shadcn UI components
├── context/         # Global state management
│   └── PartnerContext.tsx # Authentication & user state
├── hooks/           # Custom React hooks
├── lib/             # Utilities and helpers
│   └── api.ts       # API fetch wrapper
└── types/           # TypeScript type definitions
```

---

## 🔐 Authentication Flow

### Phone + OTP Login

Partners authenticate using a two-step process:

1. **Step 1: Phone Number Entry**
   - Partner enters their registered 10-digit phone number
   - System sends OTP via backend `/auth/send-otp` endpoint

2. **Step 2: OTP Verification**
   - Partner enters 6-digit OTP
   - System validates via `/auth/partner/login` endpoint
   - On success: JWT token + user data stored in `localStorage`
   - Auto-navigates to `/dashboard`

### Session Persistence

- **Token Storage**: `partnerAuthToken` in localStorage
- **User Data**: `partnerUser` JSON in localStorage
- **Auto-Restore**: `PartnerContext` checks localStorage on app load
- **Logout**: Clears localStorage and redirects to `/login`

---

## 📊 Dashboard

The dashboard is the central hub with 5 main tabs accessible via a sidebar:

### 1. **Orders Tab** 📦
- Real-time order list with status indicators
- Order details (items, customer info, total)
- Status update controls:
  - Confirm Order
  - Mark as Preparing
  - Mark as Ready
  - Mark as Completed
- Sound notifications for new orders

### 2. **Menu Tab** 🍔
- Product catalog management
- Add new menu items (name, price, category, image)
- Edit existing items
- Toggle item availability (in-stock/out-of-stock)
- Delete items

### 3. **Analytics Tab** 📈
- **Key Metrics**:
  - Total Orders (today)
  - Total Revenue (today)
  - Average Order Value
  - Total Customers
- **Charts**:
  - Revenue trend (last 7 days)
  - Category distribution (pie chart)
- **Top Products**: Best-selling items ranked by quantity

### 4. **Offers Tab** 🏷️
- Create promotional deals
- Set discount percentages
- Define valid dates (start/end)
- Toggle offer activation
- Delete expired offers

### 5. **Team Tab** 👥
- View all staff members
- Add new team members (name, phone, role)
- Assign roles: Manager or Cashier
- Remove team members

### Additional Features
- **Outlet Status Toggle**: Open/Closed switch (top-right corner)
- **Profile Settings**: Update outlet details (phone, location, hours)
- **Notifications**: Real-time alerts for order updates

---

## 🗂️ Key Files & Their Roles

### Core Application

| File | Purpose |
|------|---------|
| `App.tsx` | Main app component with providers and routing |
| `main.tsx` | Entry point - renders React root |
| `index.html` | HTML template with meta tags and favicon |

### Context & State

| File | Purpose |
|------|---------|
| `PartnerContext.tsx` | Authentication state, login/logout, user data |

### Pages

| File | Route | Purpose |
|------|-------|---------|
| `Index.tsx` | `/` | Landing page with portal overview |
| `Login.tsx` | `/login` | Partner authentication (Phone + OTP) |
| `Dashboard.tsx` | `/dashboard` | Main dashboard container |
| `NotFound.tsx` | `*` | 404 error page |

### Dashboard Components

| Component | Purpose |
|-----------|---------|
| `OrdersTab.tsx` | Order management interface |
| `MenuTab.tsx` | Product catalog CRUD operations |
| `AnalyticsTab.tsx` | Business metrics and charts |
| `OffersTab.tsx` | Promotional deals management |
| `TeamTab.tsx` | Staff member management |
| `ProfileTab.tsx` | Outlet settings and configuration |
| `NotificationsSheet.tsx` | Notification sidebar |

---

## 🔧 API Integration

### Base URL
Configured in `.env` as `VITE_API_URL` (default: `http://localhost:3000/api`)

### Key Endpoints

| Endpoint | Method | Purpose |
|----------|--------|---------|
| `/auth/send-otp` | POST | Send OTP to phone |
| `/auth/partner/login` | POST | Verify OTP and login |
| `/outlets/:id` | GET | Fetch outlet details |
| `/outlets/:id` | PATCH | Update outlet settings |
| `/outlet/:id/orders` | GET | Fetch outlet's orders |
| `/orders/:id/status` | PATCH | Update order status |
| `/menu/items` | GET/POST | Fetch/create menu items |
| `/menu/items/:id` | PATCH/DELETE | Update/delete menu item |
| `/analytics/stats` | GET | Fetch analytics data |
| `/team` | GET/POST/DELETE | Manage team members |

---

## 🎨 UI/UX Highlights

### Design System
- **Brand Colors**:
  - Primary: Orange `#FF5500`
  - Background: Black gradients
  - Accents: White and gray tones
- **Typography**: Inter + Outfit fonts via Google Fonts
- **Components**: Fully accessible Radix UI primitives
- **Animations**: Smooth transitions and micro-interactions

### Responsive Design
- Mobile-first approach
- Sidebar collapses on smaller screens
- Touch-friendly buttons and inputs
- Optimized for tablets and desktops

---

## 🚀 Getting Started

### Prerequisites
- Node.js 18+ and npm/bun
- Backend API running (default: `localhost:3000`)

### Installation

```bash
# Navigate to partner app directory
cd Zordr_partner_app

# Install dependencies
npm install  # or: bun install

# Create .env file
echo "VITE_API_URL=http://localhost:3000/api" > .env

# Start development server
npm run dev  # or: bun run dev
```

### Build for Production

```bash
npm run build     # Creates optimized build in /dist
npm run preview   # Preview production build locally
```

---

## 📝 Documentation Status

### ✅ Documented Files
- `src/App.tsx` - Main application component
- `src/context/PartnerContext.tsx` - Authentication context
- `src/pages/Dashboard.tsx` - Dashboard page

### 🔄 Partially Documented
- Dashboard tab components (OrdersTab, MenuTab, etc.)
- Utility functions in `/lib`

### ⏳ To Be Documented
- Individual UI components in `/components/ui`
- Custom hooks in `/hooks`
- Type definitions in `/types`

---

## 🤝 Contributing

When adding new features or components:
1. Add JSDoc comments explaining the purpose and usage
2. Follow the existing folder structure
3. Use TypeScript for type safety
4. Test with the backend API
5. Update this documentation

---

## 📞 Support

For questions about the partner app architecture or implementation, refer to:
- JSDoc comments in each file
- Inline code comments for complex logic
- This documentation file
- Backend API documentation (in `zordr-backend` folder)

---

*Last Updated: 2025-11-29*  
*Version: 1.0.0*
