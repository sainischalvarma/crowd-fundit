# 🚀 Quick Start Guide

## Easiest Way to Run (Windows)

**Just double-click `setup-and-run.bat`** - This will:
- ✅ Check if Node.js is installed
- ✅ Install all dependencies
- ✅ Clean up any conflicting processes
- ✅ Build the project
- ✅ Start the development server at http://localhost:8080

## Manual Setup (All Platforms)

```bash
# 1. Navigate to project directory
cd crowdfund-impact-hub-main

# 2. Install dependencies
npm install

# 3. Start development server
npm run dev
```

## What You'll See

1. **Login/Signup Page** - Create an account or use demo credentials
2. **Role-based Dashboards** - Different interfaces for donors, creators, and admins
3. **Campaign Management** - Create, edit, and manage crowdfunding campaigns
4. **Explore Page** - Browse and filter campaigns
5. **Analytics** - Track campaign performance

## Demo Accounts

The app accepts any email/password combination for demo purposes:
- **Admin**: Use email containing "admin" (e.g., admin@test.com)
- **Creator**: Use email containing "creator" (e.g., creator@test.com)  
- **Donor**: Any other email (e.g., donor@test.com)

## Troubleshooting

### Port Already in Use
If port 8080 is busy, the setup script will automatically kill conflicting processes.

### Missing Dependencies
Run `npm install` to ensure all packages are installed.

### Build Errors
The project uses TypeScript with relaxed settings for demo purposes. Most type errors are suppressed.

## Features Available

✅ **Authentication System** - Login/Signup with role detection  
✅ **Campaign Creation** - Multi-step form with image upload simulation  
✅ **Campaign Management** - Full CRUD operations  
✅ **User Dashboards** - Personalized for each role  
✅ **Campaign Discovery** - Browse and filter campaigns  
✅ **Sample Data** - 6 pre-loaded campaigns for testing  
✅ **Responsive Design** - Works on desktop and mobile  
✅ **Modern UI** - Built with Tailwind CSS and shadcn/ui  

## Tech Stack

- **Frontend**: React 18 + TypeScript
- **Styling**: Tailwind CSS + shadcn/ui
- **Routing**: React Router v6
- **State**: React Context API
- **Build Tool**: Vite
- **Icons**: Lucide React

---

**Need help?** Check the main README.md or DEVELOPMENT_GUIDE.md for more details.