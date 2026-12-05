/**
 * A DGT rate value, optionally accompanied by its date.
 */
export interface DgtRateItem {
  fecha?: string;
  valor?: number;
}

/**
 * DGT's response for the current exchange rate.
 */
export interface DgtCurrentResponse {
  compra?: DgtRateItem;
  venta?: DgtRateItem;
}

/**
 * A DGT historical exchange-rate response entry.
 */
export interface DgtHistoricEntry {
  fecha?: string;
  compra?: number | DgtRateItem;
  venta?: number | DgtRateItem;
}
