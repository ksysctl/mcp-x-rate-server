/** Base URL for the Banco Central de Costa Rica SDDE API. */
export const BCCR_BASE_URL =
  process.env.BCCR_BASE_URL?.trim() ||
  "https://apim.bccr.fi.cr/SDDE/api/Bccr.Ge.SDDE.Publico.Indicadores.API";

/** BCCR indicator code for the USD/CRC bid rate. */
export const BCCR_USD_CRC_BID_INDICATOR_ID = 317;

/** BCCR indicator code for the USD/CRC selling rate. */
export const BCCR_USD_CRC_SELLING_INDICATOR_ID = 318;

/** Language code requested from the BCCR SDDE API. */
export const BCCR_API_LANGUAGE = "ES";
