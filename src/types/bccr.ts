/**
 * One dated value returned in a BCCR indicator series.
 */
export interface BccrSeriesPoint {
  fecha?: string;
  valorDatoPorPeriodo?: number | null;
}

/**
 * One indicator and its returned time series from the BCCR API.
 */
export interface BccrIndicatorData {
  codigoIndicador?: string;
  series?: BccrSeriesPoint[];
}

/**
 * BCCR response envelope for an indicator series query.
 */
export interface BccrSeriesResponse {
  estado?: boolean;
  mensaje?: string;
  datos?: BccrIndicatorData[];
}
