/** Base URL for the Banco Central de Costa Rica SDDE API. */
export const BCCR_BASE_URL =
  process.env.BCCR_BASE_URL?.trim() ||
  "https://apim.bccr.fi.cr/SDDE/api/Bccr.Ge.SDDE.Publico.Indicadores.API";
