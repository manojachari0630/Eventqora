# Eventqora – Smart Event Management Platform

### Every Event, Beautifully Crafted.

## About the Project

Eventqora is a smart event management platform designed to simplify the planning and management of special occasions. It provides a convenient way for customers to explore event services, view packages, book events, and manage their bookings through a single platform.

From weddings and engagements to birthdays, anniversaries, corporate events, and private parties, Eventqora helps make every celebration memorable.

## Key Features

### Customer Features
- User registration and secure login.
- Explore available event management services.
- View event packages and pricing.
- Browse event gallery.
- Book events online.
- View and manage personal bookings.
- Submit enquiries through the contact form.
- Share reviews and feedback.
- Customer profile management.

### Admin Features
- Separate admin login and dashboard.
- Manage customer bookings.
- Update booking statuses.
- Manage event services.
- Add and update event packages.
- Manage gallery images.
- View and manage customer enquiries.
- Review and approve customer feedback.
- Monitor platform activities.

## Technologies Used

| Technology | Purpose |
|---|---|
| React | Frontend development |
| TypeScript | Type-safe development |
| Vite | Development and build tool |
| CSS | Styling and responsive design |
| Supabase | Backend, database and authentication |
| Supabase Storage | Image storage |
| GitHub | Version control and source code management |
| Netlify | Website deployment |

## Project Structure

```text
Eventqora/
│
├── src/
│   ├── assets/
│   │   └── images/
│   ├── components/
│   │   └── admin/
│   ├── contexts/
│   ├── lib/
│   ├── pages/
│   ├── types/
│   ├── App.tsx
│   ├── index.css
│   └── main.tsx
│
├── .env.example
├── .gitignore
├── index.html
├── package.json
├── tsconfig.json
└── vite.config.ts
```

## Installation and Setup

### Prerequisites

- Node.js
- npm
- Git

### 1. Clone the Repository

```bash
git clone https://github.com/manojachari0630/Eventqora.git
```

### 2. Open the Project Folder

```bash
cd Eventqora
```

### 3. Install Dependencies

```bash
npm install
```

### 4. Configure Environment Variables

Create a `.env.local` file in the project root directory and add:

```env
VITE_SUPABASE_URL=YOUR_SUPABASE_PROJECT_URL
VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_PUBLISHABLE_KEY
VITE_SUPABASE_STORAGE_BUCKET=eventora-gallery
```

Replace the placeholder values with your existing Supabase project details.

Never expose your Supabase service role key or other secret keys in frontend code.

### 5. Start the Development Server

```bash
npm run dev
```

Open the local URL displayed in your terminal to access Eventqora.

## Database

Eventqora uses Supabase for backend services.

The project includes the following database tables:

- profiles
- services
- packages
- bookings
- gallery
- enquiries
- reviews

## Deployment

The project is deployed using Netlify and connected to GitHub for version control and continuous deployment.

**GitHub Repository:**  
https://github.com/manojachari0630/Eventqora

**Live Website:**  
https://eventqora.netlify.app/

## Project Objective

The main objective of Eventqora is to provide a user-friendly digital platform that simplifies event planning, service discovery, package selection, and online event bookings while providing administrators with an efficient way to manage event-related activities.

---

**Eventqora – Every Event, Beautifully Crafted.**
