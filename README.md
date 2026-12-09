# FoodGuard

FoodGuard is an experimental food-research workspace built with Next.js.

## Features in this first version
- Upload and preview two sample photos.
- Record sample name, category, and experiment notes.
- Save experiment setup records in the current browser.
- Search experiment history and export it as CSV.
- View the planned sensor inputs and their connection status.
- Read research limitations and validation guidance.

## Run locally
\`\`\`bash
npm install
npm run dev
\`\`\`

## Deployment
Import this repository into Vercel. Framework preset: Next.js. No environment variables are required for this first version.

## Important research limitation
This first version documents experiments. It does not yet run a trained ingredient-recognition model or receive live ESP32 sensor data. Image and sensor signals must not be treated as proof that a food is free of an allergen.