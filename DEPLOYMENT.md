# CrowdFundIt Deployment Guide

## Deploy to Render

1. **Push your code to GitHub:**
   - Create a new repository on GitHub
   - Push your project code to the repository

2. **Deploy on Render:**
   - Go to [render.com](https://render.com)
   - Sign up/Login with your GitHub account
   - Click "New +" → "Web Service"
   - Connect your GitHub repository
   - Use these settings:
     - **Build Command:** `npm install && npm run build`
     - **Start Command:** `npm run preview`
     - **Environment:** Node
     - **Plan:** Free

3. **Your app will be available at:**
   `https://your-app-name.onrender.com`

## Alternative: Deploy to Netlify

1. **Build the project:**
   ```bash
   npm run build
   ```

2. **Deploy to Netlify:**
   - Go to [netlify.com](https://netlify.com)
   - Drag and drop the `dist` folder
   - Or connect your GitHub repository

## Alternative: Deploy to Vercel

1. **Install Vercel CLI:**
   ```bash
   npm i -g vercel
   ```

2. **Deploy:**
   ```bash
   vercel --prod
   ```

## Quick Deploy Commands

```bash
# Build for production
npm run build

# Preview locally
npm run preview
```

## Environment Variables

No environment variables are required for the frontend-only version with dummy data.