# CrowdFundIt Development Setup

## Quick Start Scripts

To permanently fix the directory navigation issue and easily start your development server, I've created two startup scripts:

### Option 1: Batch File (Recommended for Windows)
**File**: `start-dev.bat`
- **How to use**: Double-click the `start-dev.bat` file
- **What it does**: Automatically navigates to the correct directory and starts `npm run dev`
- **Advantage**: Works on all Windows systems without configuration

### Option 2: PowerShell Script
**File**: `start-dev.ps1`
- **How to use**: Right-click and select "Run with PowerShell"
- **What it does**: Same as batch file but with better error messages and formatting
- **Note**: May require execution policy changes (see below)

## If PowerShell Script Doesn't Work

If you get an execution policy error with the PowerShell script, run this command in PowerShell as Administrator:
```powershell
Set-ExecutionPolicy -ExecutionPolicy RemoteSigned -Scope CurrentUser
```

## Manual Commands (if scripts don't work)

If you prefer to run commands manually, always use these commands in sequence:

```bash
# Navigate to the project directory
cd "C:\FEDF\crowdfund-impact-hub-main\crowdfund-impact-hub-main"

# Start the development server
npm run dev
```

## Development Server Access

Once started, your application will be available at:
- **Local**: http://localhost:8080/
- **Network**: http://[your-ip]:8080/

## Features Available

✅ **Authentication System**: Login/Signup → Dashboard flow  
✅ **Campaign Creation**: Multi-step campaign creation form  
✅ **Campaign Management**: Full CRUD operations  
✅ **User Dashboards**: Creator, Donor, and Admin dashboards  
✅ **Explore Page**: Browse and filter campaigns  
✅ **Sample Data**: 6 pre-loaded sample campaigns  
✅ **No Third-party Branding**: Clean, professional appearance  

## Stopping the Server

Press `Ctrl + C` in the terminal to stop the development server.

---

**Recommendation**: Use the `start-dev.bat` file by double-clicking it for the easiest startup experience!