# Zordr Partner App

This project is built with:

- Vite
- TypeScript
- React
- shadcn-ui
- Tailwind CSS

## Getting Started

1. Clone the repository
2. Install dependencies:
   ```bash
   npm install
   ```
3. Run the development server:
   ```bash
   npm run dev
   ```

## Building for Production

```bash
npm run build
```

## Optional / Troubleshooting

- **npm "Unknown env config devdir"** – This comes from your system or global npm config (e.g. another package manager). To silence it, unset the env var before running npm (e.g. `$env:npm_config_devdir=$null` in PowerShell, or remove `devdir` from your user/global `.npmrc`).
- **Browserslist data outdated** – Run `npm run update-browserslist` to refresh caniuse-lite data.
