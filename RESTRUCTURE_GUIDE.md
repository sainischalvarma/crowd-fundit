# Directory Restructuring Guide

## Current Structure (PROBLEMATIC):
```
C:\FEDF\crowdfund-impact-hub-main\          ← You run npm here (NO package.json)
├── START-SERVER.bat
└── crowdfund-impact-hub-main\              ← package.json is here
    ├── package.json
    ├── src/
    └── ...
```

## Proposed Structure (FIXED):
```
C:\FEDF\crowdfund-impact-hub-main\          ← npm will work here!
├── package.json                           ← Moved here
├── src/
├── public/
├── node_modules/
└── ...
```

## How to Restructure:

### Method 1: Move Everything Up
1. Copy all files from `crowdfund-impact-hub-main\` to parent directory
2. Delete the nested `crowdfund-impact-hub-main\` folder
3. Run `npm install` to recreate node_modules

### Method 2: Work from Subfolder
1. Always navigate to `crowdfund-impact-hub-main\crowdfund-impact-hub-main\`
2. Set this as your VS Code workspace root
3. Run all npm commands from there

## Commands to Restructure:

```powershell
# Navigate to parent directory
cd "C:\FEDF\crowdfund-impact-hub-main"

# Move all files up one level
Move-Item -Path "crowdfund-impact-hub-main\*" -Destination "." -Force

# Remove empty nested directory
Remove-Item "crowdfund-impact-hub-main" -Force

# Reinstall dependencies
npm install
```

## After Restructuring:
- ✅ `npm run dev` works directly from `C:\FEDF\crowdfund-impact-hub-main\`
- ✅ No more directory navigation needed
- ✅ No more batch files required
- ✅ Standard project structure
```