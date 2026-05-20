# React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Babel](https://babeljs.io/) (or [oxc](https://oxc.rs) when used in [rolldown-vite](https://vite.dev/guide/rolldown)) for Fast Refresh
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/) for Fast Refresh

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend updating the configuration to enable type-aware lint rules:

```js
export default defineConfig([
  # Offline TB DSS (Expo)

  This is an offline-enabled decision support system (DSS) for early tuberculosis detection built with Expo (React Native). It follows the guideline document by providing symptom capture, rule-based TB risk assessment, local storage, and basic reporting.

  ## Features

  - Patient symptom intake with TB risk factors.
  - Rule-based TB risk classification (low, moderate, high).
  - Offline storage using SQLite.
  - Screening history and basic summary reporting.
  - CSV export placeholder for offline data sharing.

  ## Run the app

  ```bash
  npm install
  npm run start
  ```

  Then open it in Expo Go on Android/iOS or run a simulator.
      // other options...
