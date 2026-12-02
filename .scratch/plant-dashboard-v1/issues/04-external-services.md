# External services the app already calls

Type: research
Status: claimed
Blocked by: none

## Question

The app already calls Nominatim (geocoding from a browser, with a custom User-Agent header), Open-Meteo (weather), and a ZIP-to-Hardiness-Zone lookup (see src/utils/zoneUtils.ts). For a deployed single-user PWA, what are each service's usage terms, rate limits and reliability risks, and what are sound alternatives? Write findings to research/04-external-services.md.
