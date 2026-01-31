<div align="center">

<div style="background: linear-gradient(135deg, #1e40af 0%, #3b82f6 100%); padding: 40px; border-radius: 20px; display: inline-block;">
  <img src="https://raw.githubusercontent.com/Digital-Scape-MY/CetakNow/excard_api_references/src/assets/images/logo.svg" alt="CetakNow Logo" width="400"/>
</div>

<h1>CetakNow</h1>

### Modern Printing Business Management System

[![Vue.js](https://img.shields.io/badge/Vue.js-3.x-4FC08D?style=for-the-badge&logo=vue.js&logoColor=white)](https://vuejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.x-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Vite](https://img.shields.io/badge/Vite-5.x-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vitejs.dev/)
[![TailwindCSS](https://img.shields.io/badge/Tailwind-3.x-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Supabase](https://img.shields.io/badge/Supabase-Database-3ECF8E?style=for-the-badge&logo=supabase&logoColor=white)](https://supabase.com/)

<p align="center">
  <strong>A comprehensive solution for managing your printing business operations</strong>
</p>

---

</div>

## ✨ Features

### Core Features
| Feature | Status |
|---------|--------|
| 🔐 User Authentication | ✅ Complete |
| 👤 Profile Management | ✅ Complete |
| 📸 Avatar Upload | ✅ Complete |
| 🎨 Rubick Theme Layout | ✅ Complete |
| 🌙 Dark Mode Support | ✅ Complete |
| 📱 Responsive Design | ✅ Complete |
| 🔒 Row Level Security | ✅ Complete |

### Business Features
| Feature | Status |
|---------|--------|
| 👥 Customer Management | ✅ Complete |
| 📦 Product Management | ✅ Complete |
| 📄 Quotations | ✅ Complete |
| 🧾 Invoices | ✅ Complete |
| 📋 Purchase Orders | ✅ Complete |
| 🧾 Receipts | ✅ Complete |
| 🚚 Delivery Orders | ✅ Complete |
| 📑 E-Invoice (Malaysia MyInvois) | ✅ Complete |

### Administration
| Feature | Status |
|---------|--------|
| 👤 User Management | ✅ Complete |
| 🏢 Department & Position | ✅ Complete |
| 🔐 Role-based Permissions | ✅ Complete |
| 🏪 Company Settings | ✅ Complete |
| 📝 Document Number Settings | ✅ Complete |

### User Profile
| Feature | Status |
|---------|--------|
| 📋 Mandatory Profile Completion | ✅ Complete |
| 🏠 Address Information | ✅ Complete |
| 📱 Social Media Links | ✅ Complete |
| 🎓 Education History | ✅ Complete |
| 🚨 Emergency Contacts | ✅ Complete |
| 👔 Employment Information | ✅ Complete |
| 🆔 User Types (Staff/Intern/Vendor) | ✅ Complete |

## 🛠️ Tech Stack

<table>
<tr>
<td align="center" width="96">
<img src="https://skillicons.dev/icons?i=vue" width="48" height="48" alt="Vue" />
<br>Vue 3
</td>
<td align="center" width="96">
<img src="https://skillicons.dev/icons?i=ts" width="48" height="48" alt="TypeScript" />
<br>TypeScript
</td>
<td align="center" width="96">
<img src="https://skillicons.dev/icons?i=vite" width="48" height="48" alt="Vite" />
<br>Vite
</td>
<td align="center" width="96">
<img src="https://skillicons.dev/icons?i=tailwind" width="48" height="48" alt="Tailwind" />
<br>Tailwind
</td>
<td align="center" width="96">
<img src="https://skillicons.dev/icons?i=supabase" width="48" height="48" alt="Supabase" />
<br>Supabase
</td>
<td align="center" width="96">
<img src="https://skillicons.dev/icons?i=pinia" width="48" height="48" alt="Pinia" />
<br>Pinia
</td>
</tr>
</table>

## 🚀 Quick Start

### Prerequisites

- **Node.js** 18+
- **npm** or **yarn**
- **Supabase** account ([free tier available](https://supabase.com))

### Installation

```bash
# Clone the repository
git clone https://github.com/digitalscapemy/CetakNow.git

# Navigate to project
cd CetakNow

# Install dependencies
npm install

# Create environment file
cp .env.example .env.local
```

### Configure Supabase

1. Create a new project at [supabase.com](https://supabase.com)

2. Go to **Project Settings > API** and copy your credentials

3. Update `.env.local`:
   ```env
   VITE_SUPABASE_URL=https://your-project-id.supabase.co
   VITE_SUPABASE_ANON_KEY=your-anon-key-here
   ```

4. Run the SQL schema in **SQL Editor**:
   ```sql
   -- Copy contents from supabase/schema.sql
   ```

5. Create an `avatars` bucket in **Storage** (set to Public)

### Run Development Server

```bash
npm run dev
```

🌐 Open [http://localhost:5173](http://localhost:5173)

## 📁 Project Structure

```
CetakNow/
├── 📂 src/
│   ├── 📂 assets/css/          # Stylesheets & themes
│   ├── 📂 components/
│   │   ├── 📂 Base/            # Reusable UI components
│   │   ├── 📂 MobileMenu/      # Mobile navigation
│   │   └── 📂 TopBar/          # Top navigation bar
│   ├── 📂 layouts/             # Page layouts (Rubick theme)
│   ├── 📂 lib/                 # Supabase client
│   ├── 📂 pages/               # Page components
│   │   ├── 📄 Dashboard.vue
│   │   ├── 📄 Customers.vue
│   │   ├── 📄 Products.vue
│   │   ├── 📄 Documents.vue    # Quotations, Invoices, etc.
│   │   ├── 📄 DocumentForm.vue
│   │   ├── 📄 DocumentView.vue
│   │   ├── 📄 EInvoices.vue
│   │   ├── 📄 Users.vue
│   │   ├── 📄 Departments.vue
│   │   ├── 📄 Permissions.vue
│   │   ├── 📄 CompanySettings.vue
│   │   ├── 📄 DocumentSettings.vue
│   │   └── 📄 Profile.vue
│   ├── 📂 router/              # Vue Router config
│   ├── 📂 stores/              # Pinia state management
│   │   ├── 📄 auth.ts          # Authentication & profile
│   │   ├── 📄 customers.ts
│   │   ├── 📄 products.ts
│   │   ├── 📄 documents.ts
│   │   └── 📄 menu.ts
│   └── 📂 utils/               # Helper functions
├── 📂 supabase/
│   ├── 📄 schema.sql           # Main database schema
│   ├── 📄 invoicing-schema.sql # Documents & invoicing
│   ├── 📄 add-profile-fields.sql
│   └── 📄 add-settings-tables.sql
└── 📄 package.json
```

## 🎨 Theme

This project uses the **Rubick** theme from the Midone Vue admin template, featuring:

- 🎯 Curved sidebar navigation with active indicators
- 🌈 Gradient background (theme-1 to theme-2)
- 📐 Rounded content area
- 🔄 Smooth menu animations
- 📱 Mobile-responsive hamburger menu

## 📜 Available Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Start development server |
| `npm run build` | Build for production |
| `npm run preview` | Preview production build |

## 🔒 Security

- ✅ Supabase Row Level Security (RLS) enabled
- ✅ Environment variables for sensitive data
- ✅ Secure authentication flow
- ✅ Protected API routes

## 📄 License

**Private** - All rights reserved

---

<div align="center">

Made with ❤️ by [Digitalscape MY](https://github.com/digitalscapemy)

</div>
