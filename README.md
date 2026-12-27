# CrowdFundIt - Crowdfunding Platform

## Project Overview

CrowdFundIt is a comprehensive crowdfunding platform that connects creators, donors, and administrators to support meaningful projects and causes. Built with React, TypeScript, and modern web technologies.

## Features

- **Authentication System**: Secure login/signup with role-based access
- **Campaign Management**: Create, edit, and manage crowdfunding campaigns
- **User Dashboards**: Personalized dashboards for creators, donors, and admins
- **Campaign Discovery**: Explore and filter campaigns by category
- **Real-time Analytics**: Track campaign performance and user engagement
- **Responsive Design**: Mobile-first, accessible interface

## Quick Start

To start the development server:

```bash
# Using the convenient startup scripts (recommended)
Double-click "START-SERVER.bat" from anywhere on your system

# Or run manually from project directory
npm run dev
```

## Installation

If you need to set up the project from scratch:

```bash
# Clone the repository
git clone <repository-url>

# Navigate to project directory
cd crowdfund-impact-hub-main

# Install dependencies
npm install

# Start development server
npm run dev
```

## Development Scripts

- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run preview` - Preview production build
- `npm run lint` - Run ESLint

## Technology Stack

- **Frontend**: React 18, TypeScript, Vite
- **Styling**: Tailwind CSS, shadcn/ui components
- **Routing**: React Router v6
- **State Management**: React Context API
- **Icons**: Lucide React
- **Build Tool**: Vite

## Project Structure

```
src/
├── components/         # Reusable UI components
├── pages/             # Page components
├── contexts/          # React context providers
├── hooks/             # Custom React hooks
├── lib/               # Utility functions
└── data/              # Sample data and types
```

## User Roles

- **Creator**: Can create and manage campaigns
- **Donor**: Can browse and support campaigns
- **Admin**: Full access to platform management

## Local Development

The development server runs on `http://localhost:8080/` by default. The application includes:

- Hot module replacement for instant updates
- TypeScript support with strict type checking
- ESLint for code quality
- Tailwind CSS for styling
- Sample data for testing

## Deployment

Build the project for production:

```bash
npm run build
```

The built files will be in the `dist/` directory, ready for deployment to any static hosting service.

## License

This project is open source and available under the MIT License.
